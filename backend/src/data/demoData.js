const SUPPLIERS = [
  'IronPeak Metals',
  'North Harbor Drives',
  'Summit Pneumatics',
  'BlueRidge Controls',
  'RedLine Polymer',
  'Vector Industrial Fasteners',
  'EverForge Motion',
  'Atlas Mill Supply'
];

const CUSTOMERS = [
  'Apex Distribution DC',
  'BrightPack Foods',
  'Harbor Home Products',
  'Northstar Cold Chain',
  'Silverline Consumer Goods',
  'Cobalt Medical Devices',
  'Westgate Retail Logistics',
  'Summit Beverage Systems'
];

const EMPLOYEES = [
  'A. Rivera',
  'J. Patel',
  'M. Chen',
  'S. Thompson',
  'R. Kim',
  'D. Garcia',
  'K. Johnson',
  'L. Brown',
  'P. Nguyen',
  'T. Walker'
];

const BASE_WORK_CENTERS = [
  { code: 'CUT', name: 'Laser Cutting Cell', capacityHours: 168, scheduledHours: 147, queueHours: 19, operators: 7 },
  { code: 'FAB', name: 'Fabrication Bay', capacityHours: 184, scheduledHours: 159, queueHours: 24, operators: 10 },
  { code: 'WELD', name: 'Welding Line', capacityHours: 156, scheduledHours: 133, queueHours: 20, operators: 8 },
  { code: 'PAINT', name: 'Powder Coat Booth', capacityHours: 128, scheduledHours: 101, queueHours: 12, operators: 5 },
  { code: 'ASSY', name: 'Final Assembly', capacityHours: 196, scheduledHours: 178, queueHours: 29, operators: 12 },
  { code: 'TEST', name: 'Functional Test & Packout', capacityHours: 148, scheduledHours: 118, queueHours: 15, operators: 6 }
];

const RAW_MATERIAL_TEMPLATES = [
  {
    name: 'A36 steel sheet',
    uom: 'LB',
    costMin: 0.82,
    costMax: 1.55,
    dailyDemand: [110, 240],
    leadTime: [7, 16],
    safetyStock: [240, 620],
    lotMultiple: 250,
    specs: ['11ga 48x96', '7ga 60x120', '14ga 48x120'],
    suppliers: ['IronPeak Metals', 'Atlas Mill Supply'],
    pressureChance: 0.18
  },
  {
    name: 'aluminum extrusion',
    uom: 'FT',
    costMin: 4.8,
    costMax: 11.4,
    dailyDemand: [35, 90],
    leadTime: [9, 18],
    safetyStock: [120, 280],
    lotMultiple: 40,
    specs: ['30x30 mm', '40x80 mm', '45x90 mm'],
    suppliers: ['IronPeak Metals', 'North Harbor Drives'],
    pressureChance: 0.14
  },
  {
    name: 'servo motor',
    uom: 'EA',
    costMin: 165,
    costMax: 420,
    dailyDemand: [4, 14],
    leadTime: [14, 28],
    safetyStock: [10, 30],
    lotMultiple: 4,
    specs: ['1.5 kW', '2.0 kW', '3.0 kW'],
    suppliers: ['EverForge Motion', 'North Harbor Drives'],
    pressureChance: 0.24
  },
  {
    name: 'PLC I/O card',
    uom: 'EA',
    costMin: 48,
    costMax: 145,
    dailyDemand: [6, 18],
    leadTime: [12, 24],
    safetyStock: [14, 42],
    lotMultiple: 6,
    specs: ['16 DI', '16 DO', '8 AI / 8 AO'],
    suppliers: ['BlueRidge Controls'],
    pressureChance: 0.21
  },
  {
    name: 'photo-eye sensor',
    uom: 'EA',
    costMin: 18,
    costMax: 46,
    dailyDemand: [12, 34],
    leadTime: [8, 18],
    safetyStock: [20, 60],
    lotMultiple: 10,
    specs: ['diffuse', 'retro-reflective', 'background suppression'],
    suppliers: ['BlueRidge Controls', 'Summit Pneumatics'],
    pressureChance: 0.16
  },
  {
    name: 'pneumatic valve manifold',
    uom: 'EA',
    costMin: 55,
    costMax: 180,
    dailyDemand: [5, 16],
    leadTime: [10, 22],
    safetyStock: [12, 32],
    lotMultiple: 4,
    specs: ['4-station', '6-station', '8-station'],
    suppliers: ['Summit Pneumatics'],
    pressureChance: 0.19
  },
  {
    name: 'urethane conveyor belt',
    uom: 'FT',
    costMin: 6.5,
    costMax: 14.2,
    dailyDemand: [28, 75],
    leadTime: [7, 15],
    safetyStock: [90, 210],
    lotMultiple: 25,
    specs: ['blue food-grade', 'green general duty', 'white low-friction'],
    suppliers: ['RedLine Polymer'],
    pressureChance: 0.12
  },
  {
    name: 'hardened fastener kit',
    uom: 'EA',
    costMin: 0.12,
    costMax: 2.4,
    dailyDemand: [180, 420],
    leadTime: [5, 12],
    safetyStock: [500, 1200],
    lotMultiple: 500,
    specs: ['M6', 'M8', '1/4-20'],
    suppliers: ['Vector Industrial Fasteners'],
    pressureChance: 0.1
  }
];

const SUBASSEMBLY_TEMPLATES = [
  { name: 'Drive Module', variants: ['230V Rev A', '480V Rev B', 'High-Torque Rev C'], costMin: 95, costMax: 260, dailyDemand: [4, 12], leadTime: [4, 9], safetyStock: [8, 24] },
  { name: 'Control Cabinet', variants: ['Compact', 'Sanitary', 'Dual-Zone'], costMin: 210, costMax: 540, dailyDemand: [3, 10], leadTime: [5, 10], safetyStock: [6, 20] },
  { name: 'Conveyor Frame Kit', variants: ['1.2m', '2.4m', 'Heavy Duty'], costMin: 160, costMax: 420, dailyDemand: [4, 14], leadTime: [4, 8], safetyStock: [8, 24] },
  { name: 'Vision Inspection Module', variants: ['Single Camera', 'Dual Camera', 'Reject Diverter'], costMin: 240, costMax: 690, dailyDemand: [2, 8], leadTime: [6, 11], safetyStock: [4, 16] },
  { name: 'Palletizer Head', variants: ['Vacuum', 'Clamp', 'Hybrid'], costMin: 320, costMax: 860, dailyDemand: [2, 7], leadTime: [7, 12], safetyStock: [3, 12] },
  { name: 'Pump Skid', variants: ['CIP', 'High-Viscosity', 'Sanitary'], costMin: 280, costMax: 790, dailyDemand: [2, 7], leadTime: [5, 11], safetyStock: [4, 14] }
];

const FINISHED_GOOD_TEMPLATES = [
  { name: 'Carton Erector Cell', series: 'CE', costMin: 4200, costMax: 11200, dailyDemand: [1, 3], leadTime: [3, 7], safetyStock: [1, 4] },
  { name: 'Case Packing Line', series: 'CP', costMin: 6800, costMax: 15800, dailyDemand: [1, 2], leadTime: [4, 8], safetyStock: [1, 3] },
  { name: 'Palletizing Workcell', series: 'PW', costMin: 9100, costMax: 19800, dailyDemand: [1, 2], leadTime: [5, 9], safetyStock: [1, 3] },
  { name: 'Inspection Conveyor', series: 'IC', costMin: 3400, costMax: 8900, dailyDemand: [1, 4], leadTime: [3, 6], safetyStock: [2, 5] },
  { name: 'Mixer Transfer Station', series: 'MT', costMin: 5600, costMax: 13800, dailyDemand: [1, 3], leadTime: [4, 7], safetyStock: [1, 4] },
  { name: 'Robotic Kitting Cell', series: 'RK', costMin: 7900, costMax: 17600, dailyDemand: [1, 2], leadTime: [5, 9], safetyStock: [1, 3] }
];

const ADJUSTMENT_REASONS = [
  'Cycle count correction',
  'Supplier receipt',
  'Scrap write-off',
  'Production backflush',
  'Expedite replenishment',
  'QA hold release'
];

const round = (value, digits = 2) => Number(value.toFixed(digits));
const dateOnly = (date) => date.toISOString().split('T')[0];
const rangeInt = (random, min, max) => min + Math.floor(random() * (max - min + 1));

function createRng(seed = 20260407) {
  let value = seed % 2147483647;
  if (value <= 0) {
    value += 2147483646;
  }

  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function pick(random, values) {
  return values[Math.floor(random() * values.length)];
}

function uniquePick(random, values, count) {
  const selected = new Set();

  while (selected.size < count) {
    selected.add(pick(random, values));
  }

  return Array.from(selected);
}

function buildInventory(random) {
  const inventory = [];

  for (let index = 1; index <= 760; index += 1) {
    const template = pick(random, RAW_MATERIAL_TEMPLATES);
    const dailyDemand = rangeInt(random, template.dailyDemand[0], template.dailyDemand[1]);
    const leadTimeDays = rangeInt(random, template.leadTime[0], template.leadTime[1]);
    const safetyStock = rangeInt(random, template.safetyStock[0], template.safetyStock[1]);
    const reorderPoint = dailyDemand * leadTimeDays + safetyStock;
    const onHand = random() < template.pressureChance
      ? Math.max(10, Math.floor(reorderPoint * (0.32 + random() * 0.24)))
      : reorderPoint + rangeInt(random, Math.max(12, Math.floor(reorderPoint * 0.18)), Math.max(18, Math.floor(reorderPoint * 0.75)));
    const lotMultiple = template.lotMultiple;

    inventory.push({
      sku: `RM-${String(index).padStart(4, '0')}`,
      description: `${template.name} ${pick(random, template.specs)}`,
      category: 'raw-material',
      uom: template.uom,
      unitCost: round(template.costMin + random() * (template.costMax - template.costMin)),
      onHand,
      onOrder: rangeInt(random, 0, Math.max(4, Math.floor(reorderPoint * 0.35))),
      safetyStock,
      leadTimeDays,
      dailyDemand,
      reorderPoint,
      reorderQty: Math.ceil((reorderPoint + rangeInt(random, lotMultiple, lotMultiple * 4)) / lotMultiple) * lotMultiple,
      supplier: pick(random, template.suppliers || SUPPLIERS),
      annualDemand: dailyDemand * 250
    });
  }

  for (let index = 1; index <= 280; index += 1) {
    const template = pick(random, SUBASSEMBLY_TEMPLATES);
    const dailyDemand = rangeInt(random, template.dailyDemand[0], template.dailyDemand[1]);
    const leadTimeDays = rangeInt(random, template.leadTime[0], template.leadTime[1]);
    const safetyStock = rangeInt(random, template.safetyStock[0], template.safetyStock[1]);
    const reorderPoint = dailyDemand * leadTimeDays + safetyStock;
    const atRisk = index % 11 === 0;
    const onHand = atRisk
      ? Math.max(2, reorderPoint - rangeInt(random, 2, Math.max(6, Math.ceil(reorderPoint * 0.4))))
      : reorderPoint + rangeInt(random, 6, Math.max(12, reorderPoint * 2));

    inventory.push({
      sku: `SA-${String(index).padStart(4, '0')}`,
      description: `${template.name} ${pick(random, template.variants)}`,
      category: 'subassembly',
      uom: 'EA',
      unitCost: round(template.costMin + random() * (template.costMax - template.costMin)),
      onHand,
      onOrder: rangeInt(random, 0, Math.max(2, Math.floor(reorderPoint * 0.3))),
      safetyStock,
      leadTimeDays,
      dailyDemand,
      reorderPoint,
      reorderQty: reorderPoint + rangeInt(random, 4, 18),
      supplier: 'Internal build',
      annualDemand: dailyDemand * 180
    });
  }

  for (let index = 1; index <= 160; index += 1) {
    const template = pick(random, FINISHED_GOOD_TEMPLATES);
    const dailyDemand = rangeInt(random, template.dailyDemand[0], template.dailyDemand[1]);
    const leadTimeDays = rangeInt(random, template.leadTime[0], template.leadTime[1]);
    const safetyStock = rangeInt(random, template.safetyStock[0], template.safetyStock[1]);
    const reorderPoint = dailyDemand * leadTimeDays + safetyStock;
    const onHand = index % 8 === 0
      ? Math.max(1, reorderPoint - rangeInt(random, 1, Math.max(2, Math.ceil(reorderPoint * 0.35))))
      : reorderPoint + rangeInt(random, 1, Math.max(4, Math.ceil(reorderPoint * 1.25)));

    inventory.push({
      sku: `FG-${String(index).padStart(4, '0')}`,
      description: `${template.name} ${template.series}-${String((index % 24) + 1).padStart(2, '0')}`,
      category: 'finished-good',
      uom: 'EA',
      unitCost: round(template.costMin + random() * (template.costMax - template.costMin)),
      onHand,
      onOrder: rangeInt(random, 0, 8),
      safetyStock,
      leadTimeDays,
      dailyDemand,
      reorderPoint,
      reorderQty: reorderPoint + rangeInt(random, 1, 6),
      supplier: 'Internal production',
      annualDemand: dailyDemand * 250
    });
  }

  return inventory;
}

function buildBoms(random, inventory) {
  const rawSkus = inventory.filter((item) => item.category === 'raw-material').map((item) => item.sku);
  const subassemblySkus = inventory.filter((item) => item.category === 'subassembly').map((item) => item.sku);
  const finishedGoods = inventory.filter((item) => item.category === 'finished-good').map((item) => item.sku);
  const boms = [];

  subassemblySkus.forEach((parentSku, index) => {
    const rawComponents = uniquePick(random, rawSkus, 3 + (index % 3));

    rawComponents.forEach((componentSku) => {
      boms.push({
        parentSku,
        componentSku,
        quantityPer: round(1 + random() * 4.2)
      });
    });
  });

  finishedGoods.forEach((parentSku, index) => {
    const subComponents = uniquePick(random, subassemblySkus, 2 + (index % 2));
    const rawComponents = uniquePick(random, rawSkus, 3 + (index % 3));

    subComponents.forEach((componentSku) => {
      boms.push({
        parentSku,
        componentSku,
        quantityPer: round(1 + random() * 2.4)
      });
    });

    rawComponents.forEach((componentSku) => {
      boms.push({
        parentSku,
        componentSku,
        quantityPer: round(0.8 + random() * 4.8)
      });
    });
  });

  return boms;
}

function buildWorkOrders(random, inventory, workCenters) {
  const finishedGoods = inventory.filter((item) => item.category === 'finished-good');
  const workOrders = [];
  const now = new Date();
  now.setHours(8, 0, 0, 0);

  for (let index = 0; index < 72; index += 1) {
    const item = finishedGoods[(index * 3) % finishedGoods.length];
    const center = workCenters[(index + (index % 2)) % workCenters.length];
    const quantity = /Cell|Workcell/i.test(item.description)
      ? rangeInt(random, 2, 8)
      : rangeInt(random, 4, 18);
    const durationDays = rangeInt(random, 2, 6);
    const start = new Date(now);
    start.setDate(now.getDate() + Math.floor(index / 6) - 5);
    const end = new Date(start);
    end.setDate(start.getDate() + durationDays);
    const due = new Date(end);
    due.setDate(end.getDate() + rangeInt(random, 1, 4) - (index % 10 === 0 ? 2 : 0));

    let status = 'planned';
    let progress = 0;

    if (index < 20) {
      status = 'completed';
      progress = 100;
    } else if (index < 46) {
      status = 'in-progress';
      progress = rangeInt(random, 35, 92);
    }

    workOrders.push({
      orderNo: `WO-${String(1001 + index)}`,
      sku: item.sku,
      itemDescription: item.description,
      quantity,
      status,
      workCenter: center.code,
      priority: index + 1,
      scheduledStart: dateOnly(start),
      scheduledEnd: dateOnly(end),
      dueDate: dateOnly(due),
      progress,
      customer: pick(random, CUSTOMERS),
      rush: index % 7 === 0 || random() > 0.9,
      value: round(quantity * item.unitCost * (1.28 + random() * 0.18))
    });
  }

  return workOrders;
}

function buildLaborLogs(random, workOrders) {
  const laborLogs = [];
  const shifts = ['Day', 'Swing', 'Night'];

  workOrders
    .filter((order) => order.status !== 'planned')
    .slice(0, 40)
    .forEach((order, index) => {
      const entries = 2 + (index % 3);

      for (let offset = 0; offset < entries; offset += 1) {
        laborLogs.push({
          id: `${order.orderNo}-${offset + 1}`,
          orderNo: order.orderNo,
          employee: EMPLOYEES[(index + offset) % EMPLOYEES.length],
          hours: round(2.25 + random() * 6.75),
          shift: shifts[(index + offset) % shifts.length],
          efficiency: round(78 + random() * 19, 1),
          timestamp: `${order.scheduledStart}T${String(6 + offset * 3).padStart(2, '0')}:30:00`
        });
      }
    });

  return laborLogs;
}

function buildRisks() {
  return [
    {
      id: 'RISK-001',
      title: 'Servo motor inbound shortage on high-torque build family',
      severity: 'high',
      owner: 'Supply Chain',
      probability: '74%',
      mitigation: 'Expedite transfer from secondary supplier and prioritize open rush work orders.',
      status: 'Open'
    },
    {
      id: 'RISK-002',
      title: 'Final assembly utilization above weekly overtime target',
      severity: 'medium',
      owner: 'Production Control',
      probability: '63%',
      mitigation: 'Shift kit prep earlier and level-load release dates across TEST and ASSY.',
      status: 'Mitigating'
    },
    {
      id: 'RISK-003',
      title: 'Powder coat booth color changeovers reducing throughput',
      severity: 'medium',
      owner: 'Operations Excellence',
      probability: '46%',
      mitigation: 'Batch dark-color jobs and stage fixtures before second shift turnover.',
      status: 'Watching'
    },
    {
      id: 'RISK-004',
      title: 'New inspection conveyor revision awaiting QA sign-off',
      severity: 'low',
      owner: 'Quality',
      probability: '29%',
      mitigation: 'Complete first-article inspection and release ECN checklist this afternoon.',
      status: 'Monitoring'
    }
  ];
}

function buildTrainingModules() {
  return [
    {
      id: 'TRN-01',
      title: 'Planner Workbench Walkthrough',
      audience: 'Schedulers',
      durationMinutes: 35,
      completion: 82,
      objectives: ['Prioritize work orders', 'Review load vs capacity', 'Resolve material shortages']
    },
    {
      id: 'TRN-02',
      title: 'Shop Floor Data Collection Lab',
      audience: 'Supervisors',
      durationMinutes: 28,
      completion: 71,
      objectives: ['Clock labor', 'Report scrap', 'Close operations']
    },
    {
      id: 'TRN-03',
      title: 'MRP Exception Review Workshop',
      audience: 'Buyers & Planners',
      durationMinutes: 32,
      completion: 67,
      objectives: ['Review shortages', 'Approve expedites', 'Balance reorder policy']
    },
    {
      id: 'TRN-04',
      title: 'Executive KPI Storyboard',
      audience: 'Leadership',
      durationMinutes: 20,
      completion: 91,
      objectives: ['Interpret OTIF', 'Inventory turns', 'Escalate top risks']
    }
  ];
}

function buildInventoryAdjustments(random, inventory) {
  const focusItems = [
    inventory[6],
    inventory[48],
    inventory[120],
    inventory[255],
    inventory.find((item) => item.category === 'subassembly'),
    inventory.find((item) => item.category === 'subassembly' && item.sku.endsWith('0050')),
    inventory.find((item) => item.category === 'finished-good'),
    inventory.find((item) => item.category === 'finished-good' && item.sku.endsWith('0012'))
  ].filter(Boolean);

  return focusItems.map((item, index) => {
    const quantityDelta = item.category === 'finished-good'
      ? (index % 2 === 0 ? rangeInt(random, 1, 4) : -rangeInt(random, 1, 2))
      : item.category === 'subassembly'
        ? (index % 2 === 0 ? rangeInt(random, 2, 18) : -rangeInt(random, 1, 8))
        : (index % 3 === 0 ? rangeInt(random, 40, 180) : -rangeInt(random, 6, 30));

    return {
      id: `ADJ-${String(index + 1).padStart(3, '0')}`,
      sku: item.sku,
      quantityDelta,
      reason: ADJUSTMENT_REASONS[index % ADJUSTMENT_REASONS.length],
      changedBy: ['planner', 'supervisor', 'admin'][index % 3],
      changedAt: new Date(Date.now() - (index + 1) * 6 * 60 * 60 * 1000).toISOString()
    };
  });
}

function buildAuditLogs(workOrders, risks, inventoryAdjustments) {
  const now = Date.now();
  const hoursAgo = (hours) => new Date(now - hours * 60 * 60 * 1000).toISOString();
  const rushOrder = workOrders.find((order) => order.rush) || workOrders[0];
  const activeOrder = workOrders.find((order) => order.status === 'in-progress') || workOrders[1];
  const recentAdjustment = inventoryAdjustments[0];
  const recentRisk = risks[0];

  return [
    {
      id: 'AUDIT-001',
      eventType: 'LOGIN',
      entityType: 'auth',
      entityId: 'admin',
      actor: 'admin',
      detail: 'Admin reviewed the backlog, supplier exceptions, and user access dashboard.',
      createdAt: hoursAgo(2)
    },
    {
      id: 'AUDIT-002',
      eventType: 'LOGIN',
      entityType: 'auth',
      entityId: 'planner',
      actor: 'planner',
      detail: 'Planner opened the finite schedule and released today\'s work packages.',
      createdAt: hoursAgo(4)
    },
    {
      id: 'AUDIT-003',
      eventType: 'WO_RELEASE',
      entityType: 'work-order',
      entityId: activeOrder.orderNo,
      actor: 'planner',
      detail: `Released ${activeOrder.orderNo} for ${activeOrder.customer} into ${activeOrder.workCenter}.`,
      createdAt: hoursAgo(6)
    },
    {
      id: 'AUDIT-004',
      eventType: 'WO_EXPEDITE',
      entityType: 'work-order',
      entityId: rushOrder.orderNo,
      actor: 'supervisor',
      detail: `Expedited rush order ${rushOrder.orderNo} to protect customer ship date.`,
      createdAt: hoursAgo(8)
    },
    {
      id: 'AUDIT-005',
      eventType: 'INVENTORY_ADJUSTMENT',
      entityType: 'inventory',
      entityId: recentAdjustment?.sku || 'RM-0001',
      actor: recentAdjustment?.changedBy || 'supervisor',
      detail: `Posted ${recentAdjustment?.reason || 'cycle count correction'} for ${recentAdjustment?.sku || 'RM-0001'}.`,
      createdAt: hoursAgo(10)
    },
    {
      id: 'AUDIT-006',
      eventType: 'RISK_REVIEW',
      entityType: 'risk',
      entityId: recentRisk.id,
      actor: 'executive',
      detail: `Reviewed mitigation progress for ${recentRisk.title.toLowerCase()}.`,
      createdAt: hoursAgo(12)
    },
    {
      id: 'AUDIT-007',
      eventType: 'CAPACITY_REVIEW',
      entityType: 'capacity',
      entityId: 'ASSY',
      actor: 'planner',
      detail: 'Balanced assembly load after overtime threshold alert on second shift.',
      createdAt: hoursAgo(18)
    },
    {
      id: 'AUDIT-008',
      eventType: 'TRAINING_COMPLETION',
      entityType: 'training',
      entityId: 'TRN-03',
      actor: 'supervisor',
      detail: 'Supervisor cohort completed the MRP exception review workshop.',
      createdAt: hoursAgo(24)
    }
  ];
}

export function createDemoState(seed = 20260407) {
  const random = createRng(seed);
  const inventory = buildInventory(random);
  const boms = buildBoms(random, inventory);
  const workCenters = BASE_WORK_CENTERS.map((center) => ({ ...center }));
  const workOrders = buildWorkOrders(random, inventory, workCenters);
  const laborLogs = buildLaborLogs(random, workOrders);
  const risks = buildRisks();
  const trainingModules = buildTrainingModules();
  const inventoryAdjustments = buildInventoryAdjustments(random, inventory);
  const auditLogs = buildAuditLogs(workOrders, risks, inventoryAdjustments);

  return {
    inventory,
    boms,
    workOrders,
    workCenters,
    laborLogs,
    risks,
    trainingModules,
    inventoryAdjustments,
    auditLogs,
    generatedAt: new Date().toISOString()
  };
}

export const demoState = createDemoState();
