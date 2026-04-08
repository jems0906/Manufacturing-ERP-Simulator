import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { createDemoState } from './data/demoData.js';
import { createSeedUsers, hashPassword } from './services/authService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const schemaPath = path.join(__dirname, '../db/schema.sql');
const DAY_MS = 24 * 60 * 60 * 1000;

let repositoryMode = 'disconnected';
let pool = null;
const seedState = {
  ...createDemoState(),
  users: createSeedUsers()
};

const round = (value, digits = 2) => Number(Number(value || 0).toFixed(digits));
const useSsl = (connectionString = '') => !/localhost|127\.0\.0\.1/i.test(connectionString);
const wait = (delayMs) => new Promise((resolve) => setTimeout(resolve, delayMs));

function toDateString(value, fallbackDays = 0) {
  if (value) {
    const parsed = new Date(`${value}T08:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }
  }

  const fallback = new Date();
  fallback.setHours(8, 0, 0, 0);
  fallback.setDate(fallback.getDate() + fallbackDays);
  return fallback.toISOString().split('T')[0];
}

function generateOrderNo(workOrders) {
  const maxValue = workOrders.reduce((currentMax, order) => {
    const numericValue = Number(String(order.orderNo || '').replace(/\D/g, ''));
    return Number.isFinite(numericValue) ? Math.max(currentMax, numericValue) : currentMax;
  }, 1000);

  return `WO-${String(maxValue + 1)}`;
}

function generateRiskId(risks) {
  const maxValue = risks.reduce((currentMax, risk) => {
    const numericValue = Number(String(risk.id || '').replace(/\D/g, ''));
    return Number.isFinite(numericValue) ? Math.max(currentMax, numericValue) : currentMax;
  }, 3);

  return `RISK-${String(maxValue + 1).padStart(3, '0')}`;
}

function mapInventoryRow(row) {
  return {
    sku: row.sku,
    description: row.description,
    category: row.category,
    uom: row.uom,
    unitCost: Number(row.unit_cost),
    onHand: Number(row.on_hand),
    onOrder: Number(row.on_order),
    safetyStock: Number(row.safety_stock),
    reorderPoint: Number(row.reorder_point),
    reorderQty: Number(row.reorder_qty),
    leadTimeDays: Number(row.lead_time_days),
    dailyDemand: Number(row.daily_demand),
    supplier: row.supplier,
    annualDemand: Number(row.annual_demand)
  };
}

function mapWorkOrderRow(row) {
  return {
    orderNo: row.order_no,
    sku: row.sku,
    itemDescription: row.item_description,
    quantity: Number(row.quantity),
    status: row.status,
    workCenter: row.work_center,
    priority: Number(row.priority),
    scheduledStart: row.scheduled_start.toISOString().split('T')[0],
    scheduledEnd: row.scheduled_end.toISOString().split('T')[0],
    dueDate: row.due_date.toISOString().split('T')[0],
    progress: Number(row.progress),
    customer: row.customer_name,
    rush: row.rush,
    value: Number(row.value)
  };
}

function mapWorkCenterRow(row) {
  return {
    code: row.code,
    name: row.name,
    capacityHours: Number(row.capacity_hours),
    scheduledHours: Number(row.scheduled_hours),
    queueHours: Number(row.queue_hours),
    operators: Number(row.operators)
  };
}

function mapUserRow(row) {
  return {
    id: row.user_id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    isActive: row.is_active ?? true,
    passwordHash: row.password_hash,
    lastLogin: row.last_login ? row.last_login.toISOString() : null
  };
}

function mapAuditRow(row) {
  return {
    id: row.audit_id,
    eventType: row.event_type,
    entityType: row.entity_type,
    entityId: row.entity_id,
    actor: row.actor,
    detail: row.detail,
    createdAt: row.created_at.toISOString()
  };
}

function buildWorkOrderRecord(payload, state, existingOrder = null) {
  const sku = payload.sku || existingOrder?.sku;
  const item = state.inventory.find((candidate) => candidate.sku === sku && candidate.category === 'finished-good');

  if (!item) {
    throw new Error('Selected SKU is not a valid finished good.');
  }

  const today = new Date();
  today.setHours(8, 0, 0, 0);
  const dueDate = toDateString(payload.dueDate || existingOrder?.dueDate, 4);
  const startDate = toDateString(payload.scheduledStart || existingOrder?.scheduledStart, 0);
  const computedEnd = payload.scheduledEnd || existingOrder?.scheduledEnd
    ? toDateString(payload.scheduledEnd || existingOrder?.scheduledEnd, 2)
    : new Date(new Date(`${startDate}T08:00:00`).getTime() + 2 * DAY_MS).toISOString().split('T')[0];
  const quantity = Math.max(1, Number(payload.quantity ?? existingOrder?.quantity ?? 1));
  const status = payload.status ?? existingOrder?.status ?? 'planned';
  const priority = Math.max(
    1,
    Number(payload.priority ?? existingOrder?.priority ?? state.workOrders.reduce((maxValue, order) => Math.max(maxValue, order.priority), 0) + 1)
  );

  return {
    orderNo: existingOrder?.orderNo ?? payload.orderNo ?? generateOrderNo(state.workOrders),
    sku: item.sku,
    itemDescription: item.description,
    quantity,
    status,
    workCenter: payload.workCenter ?? existingOrder?.workCenter ?? 'ASSY',
    priority,
    scheduledStart: startDate,
    scheduledEnd: computedEnd,
    dueDate,
    progress: Number(payload.progress ?? (status === 'completed' ? 100 : status === 'in-progress' ? 65 : 0)),
    customer: payload.customer ?? existingOrder?.customer ?? 'Contoso Manufacturing',
    rush: Boolean(payload.rush ?? existingOrder?.rush ?? false),
    value: round(quantity * item.unitCost * 1.45, 2)
  };
}

function buildRiskRecord(payload, existingRisks, existingRisk = null) {
  const severity = ['low', 'medium', 'high'].includes(String(payload.severity || '').toLowerCase())
    ? String(payload.severity).toLowerCase()
    : existingRisk?.severity ?? 'medium';

  return {
    id: existingRisk?.id ?? payload.id ?? generateRiskId(existingRisks),
    title: String(payload.title ?? existingRisk?.title ?? '').trim(),
    severity,
    owner: String(payload.owner ?? existingRisk?.owner ?? 'Production Control').trim(),
    probability: String(payload.probability ?? existingRisk?.probability ?? '55%').trim(),
    mitigation: String(payload.mitigation ?? existingRisk?.mitigation ?? 'Review during daily production meeting.').trim(),
    status: String(payload.status ?? existingRisk?.status ?? 'Open').trim()
  };
}

export async function initializeRepository() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is required. Start PostgreSQL with `docker compose up -d` and configure `backend/.env`.');
  }

  const maxRetries = Math.max(1, Number(process.env.DB_INIT_MAX_RETRIES || 12));
  const retryDelayMs = Math.max(500, Number(process.env.DB_INIT_RETRY_MS || 3000));
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      pool = new Pool({
        connectionString,
        ssl: useSsl(connectionString) ? { rejectUnauthorized: false } : false
      });

      await pool.query('SELECT 1');
      await ensureSchema();
      await seedIfEmpty(seedState);
      repositoryMode = 'postgres';

      return { mode: repositoryMode };
    } catch (error) {
      lastError = error;

      if (pool) {
        await pool.end().catch(() => undefined);
        pool = null;
      }

      if (attempt >= maxRetries) {
        break;
      }

      console.warn(`Database init attempt ${attempt}/${maxRetries} failed: ${error.message}. Retrying in ${retryDelayMs}ms...`);
      await wait(retryDelayMs);
    }
  }

  throw lastError || new Error('Failed to initialize PostgreSQL repository.');
}

export function getRepositoryMode() {
  return repositoryMode;
}

async function ensureSchema() {
  const schemaSql = await fs.readFile(schemaPath, 'utf8');
  await pool.query(schemaSql);
}

async function seedIfEmpty(state) {
  const [inventoryCount, userCount] = await Promise.all([
    pool.query('SELECT COUNT(*)::int AS count FROM inventory_items'),
    pool.query('SELECT COUNT(*)::int AS count FROM app_users')
  ]);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (inventoryCount.rows[0].count === 0) {
      for (const item of state.inventory) {
        await client.query(
          `INSERT INTO inventory_items
            (sku, description, category, uom, unit_cost, on_hand, on_order, safety_stock, reorder_point, reorder_qty, lead_time_days, daily_demand, supplier, annual_demand)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [
            item.sku,
            item.description,
            item.category,
            item.uom,
            item.unitCost,
            item.onHand,
            item.onOrder,
            item.safetyStock,
            item.reorderPoint,
            item.reorderQty,
            item.leadTimeDays,
            item.dailyDemand,
            item.supplier,
            item.annualDemand
          ]
        );
      }

      for (const order of state.workOrders) {
        await client.query(
          `INSERT INTO work_orders
            (order_no, sku, item_description, quantity, status, work_center, priority, scheduled_start, scheduled_end, due_date, progress, customer_name, rush, value)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [
            order.orderNo,
            order.sku,
            order.itemDescription,
            order.quantity,
            order.status,
            order.workCenter,
            order.priority,
            order.scheduledStart,
            order.scheduledEnd,
            order.dueDate,
            order.progress,
            order.customer,
            order.rush,
            order.value
          ]
        );
      }

      for (const line of state.boms) {
        await client.query(
          'INSERT INTO bom_lines (parent_sku, component_sku, quantity_per) VALUES ($1, $2, $3)',
          [line.parentSku, line.componentSku, line.quantityPer]
        );
      }

      for (const center of state.workCenters) {
        await client.query(
          `INSERT INTO work_centers
            (code, name, capacity_hours, scheduled_hours, queue_hours, operators)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [center.code, center.name, center.capacityHours, center.scheduledHours, center.queueHours, center.operators]
        );
      }

      for (const log of state.laborLogs) {
        await client.query(
          `INSERT INTO labor_logs
            (log_id, order_no, employee_name, hours, shift_name, efficiency, log_time)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [log.id, log.orderNo, log.employee, log.hours, log.shift, log.efficiency, log.timestamp]
        );
      }

      for (const risk of state.risks) {
        await client.query(
          `INSERT INTO risk_register
            (risk_id, title, severity, owner, probability, mitigation, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [risk.id, risk.title, risk.severity, risk.owner, risk.probability, risk.mitigation, risk.status]
        );
      }

      for (const module of state.trainingModules) {
        await client.query(
          `INSERT INTO training_modules
            (module_id, title, audience, duration_minutes, completion, objectives)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            module.id,
            module.title,
            module.audience,
            module.durationMinutes,
            module.completion,
            JSON.stringify(module.objectives)
          ]
        );
      }

      for (const adjustment of state.inventoryAdjustments || []) {
        await client.query(
          `INSERT INTO inventory_adjustments
            (adjustment_id, sku, quantity_delta, reason, changed_by, changed_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            adjustment.id,
            adjustment.sku,
            adjustment.quantityDelta,
            adjustment.reason,
            adjustment.changedBy,
            adjustment.changedAt
          ]
        );
      }

      for (const entry of state.auditLogs || []) {
        await client.query(
          `INSERT INTO audit_logs
            (audit_id, event_type, entity_type, entity_id, actor, detail, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            entry.id,
            entry.eventType,
            entry.entityType,
            entry.entityId,
            entry.actor,
            entry.detail,
            entry.createdAt
          ]
        );
      }
    }

    if (userCount.rows[0].count === 0) {
      for (const user of state.users) {
        await client.query(
          `INSERT INTO app_users (user_id, username, full_name, role, password_hash, is_active)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [user.id, user.username, user.fullName, user.role, user.passwordHash, user.isActive ?? true]
        );
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function getState() {
  const [inventory, workOrders, boms, workCenters, laborLogs, risks, trainingModules, adjustments] = await Promise.all([
    pool.query('SELECT * FROM inventory_items ORDER BY sku'),
    pool.query('SELECT * FROM work_orders ORDER BY priority, order_no'),
    pool.query('SELECT * FROM bom_lines ORDER BY parent_sku, component_sku'),
    pool.query('SELECT * FROM work_centers ORDER BY code'),
    pool.query('SELECT * FROM labor_logs ORDER BY log_time DESC, log_id LIMIT 50'),
    pool.query('SELECT * FROM risk_register ORDER BY risk_id'),
    pool.query('SELECT * FROM training_modules ORDER BY module_id'),
    pool.query('SELECT * FROM inventory_adjustments ORDER BY changed_at DESC LIMIT 20')
  ]);

  return {
    inventory: inventory.rows.map(mapInventoryRow),
    workOrders: workOrders.rows.map(mapWorkOrderRow),
    boms: boms.rows.map((row) => ({
      parentSku: row.parent_sku,
      componentSku: row.component_sku,
      quantityPer: Number(row.quantity_per)
    })),
    workCenters: workCenters.rows.map(mapWorkCenterRow),
    laborLogs: laborLogs.rows.map((row) => ({
      id: row.log_id,
      orderNo: row.order_no,
      employee: row.employee_name,
      hours: Number(row.hours),
      shift: row.shift_name,
      efficiency: Number(row.efficiency),
      timestamp: row.log_time.toISOString()
    })),
    risks: risks.rows.map((row) => ({
      id: row.risk_id,
      title: row.title,
      severity: row.severity,
      owner: row.owner,
      probability: row.probability,
      mitigation: row.mitigation,
      status: row.status
    })),
    trainingModules: trainingModules.rows.map((row) => ({
      id: row.module_id,
      title: row.title,
      audience: row.audience,
      durationMinutes: Number(row.duration_minutes),
      completion: Number(row.completion),
      objectives: Array.isArray(row.objectives) ? row.objectives : JSON.parse(row.objectives || '[]')
    })),
    inventoryAdjustments: adjustments.rows.map((row) => ({
      id: row.adjustment_id,
      sku: row.sku,
      quantityDelta: Number(row.quantity_delta),
      reason: row.reason,
      changedBy: row.changed_by,
      changedAt: row.changed_at.toISOString()
    }))
  };
}

export async function findUserByUsername(username) {
  const result = await pool.query('SELECT * FROM app_users WHERE LOWER(username) = LOWER($1) LIMIT 1', [username]);
  return result.rows[0] ? mapUserRow(result.rows[0]) : null;
}

export async function touchUserLogin(userId) {
  await pool.query('UPDATE app_users SET last_login = CURRENT_TIMESTAMP WHERE user_id = $1', [userId]);
}

export async function createUserRecord(payload) {
  const username = String(payload.username || '').trim().toLowerCase();
  const fullName = String(payload.fullName || '').trim();
  const password = String(payload.password || '');
  const role = ['planner', 'supervisor', 'executive'].includes(String(payload.role || '').toLowerCase())
    ? String(payload.role).toLowerCase()
    : 'executive';

  if (!username || !fullName || password.length < 8) {
    throw new Error('Full name, username, and a password with at least 8 characters are required.');
  }

  const existingUser = await findUserByUsername(username);

  if (existingUser) {
    throw new Error('That username is already in use.');
  }

  const user = {
    id: `USR-${randomUUID().slice(0, 8).toUpperCase()}`,
    username,
    fullName,
    role,
    isActive: true,
    passwordHash: hashPassword(password),
    lastLogin: null
  };

  await pool.query(
    `INSERT INTO app_users (user_id, username, full_name, role, password_hash, is_active)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [user.id, user.username, user.fullName, user.role, user.passwordHash, true]
  );

  return user;
}

export async function getAuditLogs(limit = 40) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 40, 100));

  const result = await pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1', [safeLimit]);
  return result.rows.map(mapAuditRow);
}

export async function listUsers() {
  const result = await pool.query('SELECT * FROM app_users ORDER BY username');
  return result.rows.map((row) => ({
    id: row.user_id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    isActive: row.is_active ?? true,
    lastLogin: row.last_login ? row.last_login.toISOString() : null
  }));
}

export async function updateUserAccess(userId, payload) {
  const allowedRoles = ['admin', 'planner', 'supervisor', 'executive'];
  const nextRole = allowedRoles.includes(String(payload.role || '').toLowerCase())
    ? String(payload.role).toLowerCase()
    : null;
  const nextIsActive = typeof payload.isActive === 'boolean' ? payload.isActive : null;

  if (!nextRole && nextIsActive === null) {
    throw new Error('A valid role or active flag is required.');
  }

  const result = await pool.query(
    `UPDATE app_users
        SET role = COALESCE($2, role),
            is_active = COALESCE($3, is_active),
            updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $1
      RETURNING *`,
    [userId, nextRole, nextIsActive]
  );

  if (!result.rows[0]) {
    return null;
  }

  return {
    id: result.rows[0].user_id,
    username: result.rows[0].username,
    fullName: result.rows[0].full_name,
    role: result.rows[0].role,
    isActive: result.rows[0].is_active ?? true,
    lastLogin: result.rows[0].last_login ? result.rows[0].last_login.toISOString() : null
  };
}

export async function logAuditEvent(payload) {
  const record = {
    id: `AUD-${randomUUID().slice(0, 8)}`,
    eventType: String(payload.eventType || 'UNKNOWN').trim().toUpperCase(),
    entityType: String(payload.entityType || 'system').trim().toLowerCase(),
    entityId: String(payload.entityId || '').trim() || null,
    actor: String(payload.actor || 'system').trim(),
    detail: String(payload.detail || '').trim(),
    createdAt: new Date().toISOString()
  };

  await pool.query(
    `INSERT INTO audit_logs (audit_id, event_type, entity_type, entity_id, actor, detail)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [record.id, record.eventType, record.entityType, record.entityId, record.actor, record.detail]
  );

  return record;
}

export async function createWorkOrderRecord(payload) {
  const state = await getState();
  const record = buildWorkOrderRecord(payload, state);

  await pool.query(
    `INSERT INTO work_orders
      (order_no, sku, item_description, quantity, status, work_center, priority, scheduled_start, scheduled_end, due_date, progress, customer_name, rush, value)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
    [
      record.orderNo,
      record.sku,
      record.itemDescription,
      record.quantity,
      record.status,
      record.workCenter,
      record.priority,
      record.scheduledStart,
      record.scheduledEnd,
      record.dueDate,
      record.progress,
      record.customer,
      record.rush,
      record.value
    ]
  );

  return record;
}

export async function updateWorkOrderRecord(orderNo, payload) {
  const state = await getState();
  const existingOrder = state.workOrders.find((order) => order.orderNo === orderNo);

  if (!existingOrder) {
    return null;
  }

  const record = buildWorkOrderRecord({ ...existingOrder, ...payload }, state, existingOrder);

  await pool.query(
    `UPDATE work_orders
        SET sku = $2,
            item_description = $3,
            quantity = $4,
            status = $5,
            work_center = $6,
            priority = $7,
            scheduled_start = $8,
            scheduled_end = $9,
            due_date = $10,
            progress = $11,
            customer_name = $12,
            rush = $13,
            value = $14,
            updated_at = CURRENT_TIMESTAMP
      WHERE order_no = $1`,
    [
      record.orderNo,
      record.sku,
      record.itemDescription,
      record.quantity,
      record.status,
      record.workCenter,
      record.priority,
      record.scheduledStart,
      record.scheduledEnd,
      record.dueDate,
      record.progress,
      record.customer,
      record.rush,
      record.value
    ]
  );

  return record;
}

export async function deleteWorkOrderRecord(orderNo) {
  const result = await pool.query('DELETE FROM work_orders WHERE order_no = $1 RETURNING *', [orderNo]);
  return result.rows[0] ? mapWorkOrderRow(result.rows[0]) : null;
}

export async function saveRiskRecord(payload) {
  const state = await getState();
  const existingRisk = state.risks.find((risk) => risk.id === (payload.id || payload.riskId));
  const record = buildRiskRecord(payload, state.risks, existingRisk);

  if (!record.title) {
    throw new Error('Risk title is required.');
  }

  await pool.query(
    `INSERT INTO risk_register (risk_id, title, severity, owner, probability, mitigation, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (risk_id)
     DO UPDATE SET
       title = EXCLUDED.title,
       severity = EXCLUDED.severity,
       owner = EXCLUDED.owner,
       probability = EXCLUDED.probability,
       mitigation = EXCLUDED.mitigation,
       status = EXCLUDED.status,
       updated_at = CURRENT_TIMESTAMP`,
    [record.id, record.title, record.severity, record.owner, record.probability, record.mitigation, record.status]
  );

  return record;
}

export async function deleteRiskRecord(riskId) {
  const result = await pool.query('DELETE FROM risk_register WHERE risk_id = $1 RETURNING *', [riskId]);
  return result.rows[0]
    ? {
        id: result.rows[0].risk_id,
        title: result.rows[0].title,
        severity: result.rows[0].severity,
        owner: result.rows[0].owner,
        probability: result.rows[0].probability,
        mitigation: result.rows[0].mitigation,
        status: result.rows[0].status
      }
    : null;
}

export async function adjustInventoryItem(sku, payload) {
  const quantityDelta = Number(payload.quantityDelta || 0);
  const reason = String(payload.reason || 'Inventory adjustment').trim();
  const changedBy = String(payload.changedBy || 'system').trim();

  if (!sku || !quantityDelta || !reason) {
    throw new Error('SKU, quantity delta, and reason are required.');
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const itemResult = await client.query(
      `UPDATE inventory_items
          SET on_hand = GREATEST(0, on_hand + $2),
              updated_at = CURRENT_TIMESTAMP
        WHERE sku = $1
        RETURNING *`,
      [sku, quantityDelta]
    );

    if (!itemResult.rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }

    const adjustmentId = `ADJ-${randomUUID().slice(0, 8)}`;
    await client.query(
      `INSERT INTO inventory_adjustments (adjustment_id, sku, quantity_delta, reason, changed_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [adjustmentId, sku, quantityDelta, reason, changedBy]
    );

    await client.query('COMMIT');

    return {
      item: mapInventoryRow(itemResult.rows[0]),
      adjustment: {
        id: adjustmentId,
        sku,
        quantityDelta,
        reason,
        changedBy,
        changedAt: new Date().toISOString()
      }
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function saveWorkOrders(workOrders) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const order of workOrders) {
      await client.query(
        `INSERT INTO work_orders
          (order_no, sku, item_description, quantity, status, work_center, priority, scheduled_start, scheduled_end, due_date, progress, customer_name, rush, value)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT (order_no)
         DO UPDATE SET
           sku = EXCLUDED.sku,
           item_description = EXCLUDED.item_description,
           quantity = EXCLUDED.quantity,
           status = EXCLUDED.status,
           work_center = EXCLUDED.work_center,
           priority = EXCLUDED.priority,
           scheduled_start = EXCLUDED.scheduled_start,
           scheduled_end = EXCLUDED.scheduled_end,
           due_date = EXCLUDED.due_date,
           progress = EXCLUDED.progress,
           customer_name = EXCLUDED.customer_name,
           rush = EXCLUDED.rush,
           value = EXCLUDED.value,
           updated_at = CURRENT_TIMESTAMP`,
        [
          order.orderNo,
          order.sku,
          order.itemDescription,
          order.quantity,
          order.status,
          order.workCenter,
          order.priority,
          order.scheduledStart,
          order.scheduledEnd,
          order.dueDate,
          order.progress,
          order.customer,
          order.rush,
          order.value
        ]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function saveInventory(inventory) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const item of inventory) {
      await client.query(
        `INSERT INTO inventory_items
          (sku, description, category, uom, unit_cost, on_hand, on_order, safety_stock, reorder_point, reorder_qty, lead_time_days, daily_demand, supplier, annual_demand)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT (sku)
         DO UPDATE SET
           description = EXCLUDED.description,
           category = EXCLUDED.category,
           uom = EXCLUDED.uom,
           unit_cost = EXCLUDED.unit_cost,
           on_hand = EXCLUDED.on_hand,
           on_order = EXCLUDED.on_order,
           safety_stock = EXCLUDED.safety_stock,
           reorder_point = EXCLUDED.reorder_point,
           reorder_qty = EXCLUDED.reorder_qty,
           lead_time_days = EXCLUDED.lead_time_days,
           daily_demand = EXCLUDED.daily_demand,
           supplier = EXCLUDED.supplier,
           annual_demand = EXCLUDED.annual_demand,
           updated_at = CURRENT_TIMESTAMP`,
        [
          item.sku,
          item.description,
          item.category,
          item.uom,
          item.unitCost,
          item.onHand,
          item.onOrder,
          item.safetyStock,
          item.reorderPoint,
          item.reorderQty,
          item.leadTimeDays,
          item.dailyDemand,
          item.supplier,
          item.annualDemand
        ]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
