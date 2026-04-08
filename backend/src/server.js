import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  adjustInventoryItem,
  createUserRecord,
  createWorkOrderRecord,
  deleteRiskRecord,
  deleteWorkOrderRecord,
  findUserByUsername,
  getAuditLogs,
  getRepositoryMode,
  getState,
  initializeRepository,
  listUsers,
  logAuditEvent,
  saveInventory,
  saveRiskRecord,
  saveWorkOrders,
  touchUserLogin,
  updateUserAccess,
  updateWorkOrderRecord
} from './repository.js';
import {
  buildDashboardPayload,
  calculateBomRollup,
  calculateCapacitySnapshot,
  calculateMrp,
  calculateExecutiveMetrics,
  getFinishedGoods,
  getRiskRegister,
  getTrainingSummary,
  resequenceOrders,
  updateOrderStatus
} from './services/erpEngine.js';
import { issueToken, sanitizeUser, verifyPassword, verifyToken } from './services/authService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();
const app = express();
const port = Number(process.env.PORT || 4000);
const RBAC_MATRIX = [
  { role: 'admin', description: 'Manages users, roles, and full ERP operations.', permissions: ['user-admin', 'orders-crud', 'inventory-adjust', 'risk-admin', 'schedule-control'] },
  { role: 'planner', description: 'Runs planning and shop-floor transactions.', permissions: ['orders-crud', 'inventory-adjust', 'risk-admin', 'schedule-control'] },
  { role: 'supervisor', description: 'Updates execution and records floor events.', permissions: ['orders-update', 'inventory-adjust', 'risk-update', 'schedule-control'] },
  { role: 'executive', description: 'Read-only access to dashboards, risks, and audit history.', permissions: ['dashboard-read', 'audit-read'] }
];

app.use(cors());
app.use(express.json());

function getBearerToken(request) {
  const authorizationHeader = request.headers.authorization || '';
  if (authorizationHeader.startsWith('Bearer ')) {
    return authorizationHeader.slice(7);
  }

  return String(request.query.token || '');
}

function requireAuth(request, response, next) {
  try {
    const token = getBearerToken(request);

    if (!token) {
      response.status(401).json({ message: 'Authentication required.' });
      return;
    }

    request.user = verifyToken(token);
    next();
  } catch (error) {
    response.status(401).json({ message: 'Invalid or expired session.' });
  }
}

function requireRole(...allowedRoles) {
  return (request, response, next) => {
    if (!request.user || !allowedRoles.includes(request.user.role)) {
      response.status(403).json({ message: 'Your role does not have permission to perform this action.' });
      return;
    }

    next();
  };
}

async function recordAuditEvent(payload) {
  try {
    await logAuditEvent(payload);
  } catch (error) {
    console.warn(`Audit log skipped: ${error.message}`);
  }
}

app.get('/api/health', (request, response) => {
  response.json({ status: 'ok', mode: getRepositoryMode() });
});

app.post('/api/auth/login', async (request, response, next) => {
  try {
    const username = String(request.body.username || '').trim();
    const password = String(request.body.password || '');

    if (!username || !password) {
      response.status(400).json({ message: 'Username and password are required.' });
      return;
    }

    const user = await findUserByUsername(username);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      response.status(401).json({ message: 'Invalid username or password.' });
      return;
    }

    if (user.isActive === false) {
      response.status(403).json({ message: 'This account has been suspended by an administrator.' });
      return;
    }

    await touchUserLogin(user.id);
    const profile = sanitizeUser({ ...user, lastLogin: new Date().toISOString() });
    await recordAuditEvent({
      eventType: 'LOGIN',
      entityType: 'user',
      entityId: user.id,
      actor: user.username,
      detail: `${user.fullName} signed in as ${user.role}.`
    });

    response.json({
      token: issueToken(profile),
      user: profile
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/register', async (request, response, next) => {
  try {
    const user = await createUserRecord({
      fullName: request.body.fullName,
      username: request.body.username,
      password: request.body.password,
      role: request.body.role
    });

    await touchUserLogin(user.id);
    const profile = sanitizeUser({ ...user, lastLogin: new Date().toISOString() });
    await recordAuditEvent({
      eventType: 'REGISTER',
      entityType: 'user',
      entityId: user.id,
      actor: user.username,
      detail: `${user.fullName} registered with ${user.role} access.`
    });

    response.status(201).json({
      token: issueToken(profile),
      user: profile
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/auth/me', requireAuth, (request, response) => {
  response.json({ user: request.user });
});

app.get('/api/audit', requireAuth, async (request, response, next) => {
  try {
    const items = await getAuditLogs(Number(request.query.limit || 30));
    response.json({ items });
  } catch (error) {
    next(error);
  }
});

app.get('/api/admin/rbac', requireAuth, async (request, response) => {
  response.json({ matrix: RBAC_MATRIX });
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), async (request, response, next) => {
  try {
    const users = await listUsers();
    response.json({ users });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/admin/users/:userId', requireAuth, requireRole('admin'), async (request, response, next) => {
  try {
    const user = await updateUserAccess(request.params.userId, {
      role: request.body.role,
      isActive: request.body.isActive
    });

    if (!user) {
      response.status(404).json({ message: 'User not found.' });
      return;
    }

    await recordAuditEvent({
      eventType: 'USER_ACCESS_UPDATE',
      entityType: 'user',
      entityId: user.id,
      actor: request.user.username,
      detail: `Updated ${user.username} to ${user.role} (${user.isActive ? 'active' : 'suspended'}).`
    });

    response.json({ user });
  } catch (error) {
    next(error);
  }
});

app.get('/api/dashboard', async (request, response, next) => {
  try {
    const state = await getState();
    response.json(buildDashboardPayload(state));
  } catch (error) {
    next(error);
  }
});

app.get('/api/orders', async (request, response, next) => {
  try {
    const state = await getState();
    response.json({
      orders: state.workOrders.sort((left, right) => left.priority - right.priority),
      summary: calculateExecutiveMetrics(state)
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/orders', requireAuth, requireRole('admin', 'planner', 'supervisor'), async (request, response, next) => {
  try {
    const payload = {
      sku: request.body.sku,
      quantity: request.body.quantity,
      workCenter: request.body.workCenter,
      dueDate: request.body.dueDate,
      scheduledStart: request.body.scheduledStart,
      scheduledEnd: request.body.scheduledEnd,
      customer: request.body.customer,
      rush: request.body.rush,
      status: request.body.status || 'planned'
    };

    const order = await createWorkOrderRecord(payload);
    await recordAuditEvent({
      eventType: 'WORK_ORDER_CREATE',
      entityType: 'work-order',
      entityId: order.orderNo,
      actor: request.user.username,
      detail: `Created ${order.orderNo} for ${order.sku} (${order.quantity} units).`
    });
    const state = await getState();
    response.status(201).json({ order, orders: state.workOrders, summary: calculateExecutiveMetrics(state) });
  } catch (error) {
    next(error);
  }
});

app.put('/api/orders/:orderNo', requireAuth, requireRole('admin', 'planner', 'supervisor'), async (request, response, next) => {
  try {
    const order = await updateWorkOrderRecord(request.params.orderNo, request.body);

    if (!order) {
      response.status(404).json({ message: 'Work order not found.' });
      return;
    }

    await recordAuditEvent({
      eventType: 'WORK_ORDER_UPDATE',
      entityType: 'work-order',
      entityId: order.orderNo,
      actor: request.user.username,
      detail: `Updated ${order.orderNo} for ${order.sku}.`
    });
    const state = await getState();
    response.json({ order, orders: state.workOrders, summary: calculateExecutiveMetrics(state) });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/orders/:orderNo', requireAuth, requireRole('admin', 'planner', 'supervisor'), async (request, response, next) => {
  try {
    const { status } = request.body;
    const validStatuses = new Set(['planned', 'in-progress', 'completed']);

    if (!validStatuses.has(status)) {
      response.status(400).json({ message: 'Invalid status.' });
      return;
    }

    const state = await getState();
    const order = updateOrderStatus(state, request.params.orderNo, status);

    if (!order) {
      response.status(404).json({ message: 'Work order not found.' });
      return;
    }

    await saveWorkOrders(state.workOrders);
    await saveInventory(state.inventory);
    await recordAuditEvent({
      eventType: 'WORK_ORDER_STATUS',
      entityType: 'work-order',
      entityId: order.orderNo,
      actor: request.user.username,
      detail: `Set ${order.orderNo} to ${status}.`
    });

    response.json({ order, summary: calculateExecutiveMetrics(state) });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/orders/:orderNo', requireAuth, requireRole('admin', 'planner'), async (request, response, next) => {
  try {
    const order = await deleteWorkOrderRecord(request.params.orderNo);

    if (!order) {
      response.status(404).json({ message: 'Work order not found.' });
      return;
    }

    await recordAuditEvent({
      eventType: 'WORK_ORDER_DELETE',
      entityType: 'work-order',
      entityId: request.params.orderNo,
      actor: request.user.username,
      detail: `Deleted work order ${request.params.orderNo}.`
    });

    response.json({ deleted: true, orderNo: request.params.orderNo });
  } catch (error) {
    next(error);
  }
});

app.post('/api/schedule/resequence', requireAuth, requireRole('admin', 'planner', 'supervisor'), async (request, response, next) => {
  try {
    const { orderedIds } = request.body;

    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      response.status(400).json({ message: 'orderedIds must be a non-empty array.' });
      return;
    }

    const state = await getState();
    const orders = resequenceOrders(state, orderedIds);
    await saveWorkOrders(orders);
    await recordAuditEvent({
      eventType: 'SCHEDULE_RESEQUENCE',
      entityType: 'schedule',
      entityId: orderedIds[0],
      actor: request.user.username,
      detail: `Resequenced ${orderedIds.length} open work orders.`
    });

    response.json({ orders, summary: calculateExecutiveMetrics(state) });
  } catch (error) {
    next(error);
  }
});

app.get('/api/inventory', async (request, response, next) => {
  try {
    const state = await getState();
    const limit = Number(request.query.limit || 20);
    const search = String(request.query.search || '').toLowerCase();

    const items = state.inventory
      .filter((item) => !search || item.sku.toLowerCase().includes(search) || item.description.toLowerCase().includes(search))
      .sort((left, right) => (left.onHand - left.reorderPoint) - (right.onHand - right.reorderPoint))
      .slice(0, limit);

    const alerts = state.inventory
      .filter((item) => item.onHand <= item.reorderPoint)
      .slice(0, 12)
      .map((item) => ({
        ...item,
        gap: item.reorderPoint - item.onHand
      }));

    response.json({
      items,
      alerts,
      finishedGoods: getFinishedGoods(state),
      totalSkus: state.inventory.length,
      adjustments: (state.inventoryAdjustments || []).slice(0, 6)
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/inventory/:sku/adjust', requireAuth, requireRole('admin', 'planner', 'supervisor'), async (request, response, next) => {
  try {
    const result = await adjustInventoryItem(request.params.sku, {
      quantityDelta: request.body.quantityDelta,
      reason: request.body.reason,
      changedBy: request.user.fullName || request.user.username
    });

    if (!result) {
      response.status(404).json({ message: 'Inventory item not found.' });
      return;
    }

    await recordAuditEvent({
      eventType: 'INVENTORY_ADJUST',
      entityType: 'inventory',
      entityId: request.params.sku,
      actor: request.user.username,
      detail: `Adjusted ${request.params.sku} by ${result.adjustment.quantityDelta} for ${result.adjustment.reason}.`
    });

    response.json(result);
  } catch (error) {
    next(error);
  }
});

app.get('/api/boms/:sku', async (request, response, next) => {
  try {
    const state = await getState();
    response.json(calculateBomRollup(state, request.params.sku));
  } catch (error) {
    next(error);
  }
});

app.get('/api/shop-floor', async (request, response, next) => {
  try {
    const state = await getState();
    response.json({
      workCenters: calculateCapacitySnapshot(state),
      labor: state.laborLogs.slice(0, 20)
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/mrp', async (request, response, next) => {
  try {
    const state = await getState();
    response.json(calculateMrp(state));
  } catch (error) {
    next(error);
  }
});

app.get('/api/risks', async (request, response, next) => {
  try {
    const state = await getState();
    response.json({
      ...getRiskRegister(state),
      editableRisks: state.risks
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/risks', requireAuth, requireRole('admin', 'planner', 'supervisor'), async (request, response, next) => {
  try {
    const risk = await saveRiskRecord(request.body);
    await recordAuditEvent({
      eventType: 'RISK_CREATE',
      entityType: 'risk',
      entityId: risk.id,
      actor: request.user.username,
      detail: `Created risk ${risk.id}: ${risk.title}`
    });
    response.status(201).json({ risk });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/risks/:riskId', requireAuth, requireRole('admin', 'planner', 'supervisor'), async (request, response, next) => {
  try {
    const risk = await saveRiskRecord({ ...request.body, id: request.params.riskId });
    await recordAuditEvent({
      eventType: 'RISK_UPDATE',
      entityType: 'risk',
      entityId: risk.id,
      actor: request.user.username,
      detail: `Updated risk ${risk.id} to ${risk.status}.`
    });
    response.json({ risk });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/risks/:riskId', requireAuth, requireRole('admin', 'planner'), async (request, response, next) => {
  try {
    const risk = await deleteRiskRecord(request.params.riskId);

    if (!risk) {
      response.status(404).json({ message: 'Risk not found.' });
      return;
    }

    await recordAuditEvent({
      eventType: 'RISK_DELETE',
      entityType: 'risk',
      entityId: request.params.riskId,
      actor: request.user.username,
      detail: `Deleted risk ${request.params.riskId}.`
    });

    response.json({ deleted: true, riskId: request.params.riskId });
  } catch (error) {
    next(error);
  }
});

app.get('/api/training', async (request, response, next) => {
  try {
    const state = await getState();
    response.json(getTrainingSummary(state));
  } catch (error) {
    next(error);
  }
});

app.get('/api/capacity', async (request, response, next) => {
  try {
    const state = await getState();
    response.json({ capacity: calculateCapacitySnapshot(state) });
  } catch (error) {
    next(error);
  }
});

app.get('/api/capacity/stream', async (request, response) => {
  response.setHeader('Content-Type', 'text/event-stream');
  response.setHeader('Cache-Control', 'no-cache');
  response.setHeader('Connection', 'keep-alive');
  response.flushHeaders?.();

  let tick = 0;

  const pushUpdate = async () => {
    const state = await getState();
    response.write(`data: ${JSON.stringify({ capacity: calculateCapacitySnapshot(state, (tick += 1)) })}\n\n`);
  };

  await pushUpdate();
  const intervalId = setInterval(pushUpdate, 4000);

  request.on('close', () => {
    clearInterval(intervalId);
    response.end();
  });
});

const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');

if (existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.get('*', (request, response) => {
    response.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

app.use((error, request, response, next) => {
  console.error(error);
  response.status(500).json({ message: error.message || 'Unexpected server error.' });
});

initializeRepository()
  .then(({ mode }) => {
    app.listen(port, () => {
      console.log(`Manufacturing ERP API listening on http://localhost:${port} (${mode} mode)`);
    });
  })
  .catch((error) => {
    console.error('Failed to initialize repository', error);
    process.exit(1);
  });
