const DAY_MS = 24 * 60 * 60 * 1000;
const round = (value, digits = 2) => Number(value.toFixed(digits));
const sum = (items, selector) => items.reduce((total, item) => total + selector(item), 0);
const toDate = (value) => new Date(`${value}T08:00:00`);

export function getInventoryMap(state) {
  return new Map(state.inventory.map((item) => [item.sku, item]));
}

export function getFinishedGoods(state, limit = 30) {
  return state.inventory
    .filter((item) => item.category === 'finished-good')
    .slice(0, limit)
    .map(({ sku, description }) => ({ sku, description }));
}

export function calculateBomRollup(state, parentSku) {
  const inventoryMap = getInventoryMap(state);
  const parent = inventoryMap.get(parentSku) ?? null;
  const components = state.boms
    .filter((line) => line.parentSku === parentSku)
    .map((line) => {
      const component = inventoryMap.get(line.componentSku);
      const unitCost = component?.unitCost ?? 0;
      const extendedCost = round(unitCost * line.quantityPer);

      return {
        ...line,
        description: component?.description ?? line.componentSku,
        category: component?.category ?? 'component',
        unitCost,
        extendedCost
      };
    });

  const materialCost = round(sum(components, (component) => component.extendedCost), 2);
  const laborCost = round(materialCost * 0.22 + 95, 2);
  const overhead = round(materialCost * 0.15 + 48, 2);
  const totalCost = round(materialCost + laborCost + overhead, 2);

  return {
    parent,
    sku: parentSku,
    components,
    totals: {
      materialCost,
      laborCost,
      overhead,
      totalCost,
      costPerAssembly: totalCost,
      targetSellPrice: round(totalCost * 1.28, 2)
    }
  };
}

export function calculateCapacitySnapshot(state, tick = Date.now() / 5000) {
  return state.workCenters.map((center, index) => {
    const variation = Math.sin((tick + index) * 0.65) * 6;
    const scheduledHours = round(Math.max(0, center.scheduledHours + variation), 1);
    const utilization = round((scheduledHours / center.capacityHours) * 100, 1);

    return {
      ...center,
      scheduledHours,
      availableHours: round(center.capacityHours - scheduledHours, 1),
      utilization,
      status: utilization > 95 ? 'Overloaded' : utilization > 85 ? 'Watch' : 'Balanced'
    };
  });
}

export function calculateMrp(state) {
  const inventoryMap = getInventoryMap(state);
  const demandMap = new Map();

  state.workOrders
    .filter((order) => order.status !== 'completed')
    .forEach((order) => {
      state.boms
        .filter((line) => line.parentSku === order.sku)
        .forEach((line) => {
          const current = demandMap.get(line.componentSku) ?? {
            sku: line.componentSku,
            grossRequirements: 0,
            peggedOrders: []
          };

          current.grossRequirements = round(current.grossRequirements + line.quantityPer * order.quantity, 2);
          current.peggedOrders.push(order.orderNo);
          demandMap.set(line.componentSku, current);
        });
    });

  const items = Array.from(demandMap.values())
    .map((entry) => {
      const item = inventoryMap.get(entry.sku);
      const available = (item?.onHand ?? 0) + (item?.onOrder ?? 0);
      const shortage = round(Math.max(0, entry.grossRequirements - available), 2);
      const recommendedOrderQty = shortage > 0 ? Math.max(item?.reorderQty ?? 0, Math.ceil(shortage)) : 0;

      return {
        sku: entry.sku,
        description: item?.description ?? 'Component',
        supplier: item?.supplier ?? 'Preferred supplier',
        grossRequirements: entry.grossRequirements,
        available,
        shortage,
        recommendedOrderQty,
        leadTimeDays: item?.leadTimeDays ?? 0,
        status: shortage > 0 ? 'Expedite' : 'Covered',
        peggedOrders: entry.peggedOrders.slice(0, 3).join(', ')
      };
    })
    .sort((left, right) => right.shortage - left.shortage || right.grossRequirements - left.grossRequirements);

  return {
    summary: {
      totalComponents: items.length,
      shortages: items.filter((item) => item.shortage > 0).length,
      expediteCount: items.filter((item) => item.shortage > 0 && item.leadTimeDays >= 12).length,
      coveragePct: round((items.filter((item) => item.shortage === 0).length / Math.max(items.length, 1)) * 100, 1)
    },
    items
  };
}

export function getRiskRegister(state) {
  const capacityRisks = calculateCapacitySnapshot(state)
    .filter((center) => center.utilization >= 90)
    .map((center) => ({
      id: `CAP-${center.code}`,
      title: `${center.name} approaching overload`,
      severity: center.utilization >= 96 ? 'high' : 'medium',
      owner: 'Production Control',
      probability: `${Math.min(99, Math.round(center.utilization))}%`,
      mitigation: 'Resequence queue, approve overtime, or move labor to the bottleneck.',
      status: 'Mitigating'
    }));

  const shortageRisks = calculateMrp(state).items
    .filter((item) => item.shortage > 0)
    .slice(0, 3)
    .map((item, index) => ({
      id: `SUP-${index + 1}`,
      title: `${item.sku} shortage against current production demand`,
      severity: item.shortage > 110 ? 'high' : 'medium',
      owner: 'Purchasing',
      probability: `${Math.min(95, 45 + item.leadTimeDays)}%`,
      mitigation: `Place ${item.recommendedOrderQty} units with ${item.supplier} and monitor ${item.peggedOrders}.`,
      status: 'Open'
    }));

  return {
    updatedAt: new Date().toISOString(),
    risks: [...state.risks, ...capacityRisks, ...shortageRisks].slice(0, 10)
  };
}

export function getTrainingSummary(state) {
  const completionRate = round(
    sum(state.trainingModules, (module) => module.completion) / Math.max(state.trainingModules.length, 1),
    1
  );

  return {
    completionRate,
    nextModule: state.trainingModules.find((module) => module.completion < 80)?.title ?? 'All modules complete',
    modules: state.trainingModules
  };
}

export function calculateExecutiveMetrics(state) {
  const completedOrders = state.workOrders.filter((order) => order.status === 'completed');
  const openOrders = state.workOrders.filter((order) => order.status !== 'completed');
  const completedOnTime = completedOrders.filter(
    (order) => toDate(order.scheduledEnd).getTime() <= toDate(order.dueDate).getTime()
  ).length;
  const inventoryValue = round(sum(state.inventory, (item) => item.onHand * item.unitCost), 2);
  const annualizedDemandValue = round(sum(state.inventory, (item) => item.annualDemand * item.unitCost), 2);
  const capacity = calculateCapacitySnapshot(state);

  return {
    orderCounts: {
      planned: state.workOrders.filter((order) => order.status === 'planned').length,
      inProgress: state.workOrders.filter((order) => order.status === 'in-progress').length,
      completed: completedOrders.length
    },
    otif: round((completedOnTime / Math.max(completedOrders.length, 1)) * 100, 1),
    inventoryTurns: round(annualizedDemandValue / Math.max(inventoryValue, 1), 2),
    reorderAlerts: state.inventory.filter((item) => item.onHand <= item.reorderPoint).length,
    wipValue: round(sum(openOrders, (order) => order.value * (1 - order.progress / 100)), 2),
    inventoryValue,
    capacityUtilization: round(sum(capacity, (center) => center.utilization) / Math.max(capacity.length, 1), 1),
    scheduleAdherence: round(88 + (completedOnTime % 6), 1)
  };
}

export function buildDashboardPayload(state) {
  const summary = calculateExecutiveMetrics(state);
  const alerts = state.inventory
    .filter((item) => item.onHand <= item.reorderPoint)
    .sort((left, right) => (left.onHand - left.reorderPoint) - (right.onHand - right.reorderPoint))
    .slice(0, 10)
    .map((item) => ({
      ...item,
      gap: item.reorderPoint - item.onHand
    }));

  const recentOrders = [...state.workOrders].sort((left, right) => left.priority - right.priority).slice(0, 12);

  return {
    summary,
    alerts,
    recentOrders,
    capacity: calculateCapacitySnapshot(state),
    stakeholderStatus: {
      headline: `${summary.otif}% OTIF with ${summary.reorderAlerts} material alerts and ${summary.capacityUtilization}% average utilization.`,
      recommendation: summary.capacityUtilization > 90
        ? 'Rebalance final assembly and fabrication over the next 48 hours.'
        : 'Plan looks healthy; maintain supplier follow-up on critical shortages.'
    }
  };
}

export function resequenceOrders(state, orderedIds) {
  const openOrders = state.workOrders
    .filter((order) => order.status !== 'completed')
    .sort((left, right) => left.priority - right.priority);
  const completedOrders = state.workOrders
    .filter((order) => order.status === 'completed')
    .sort((left, right) => left.priority - right.priority);
  const orderMap = new Map(openOrders.map((order) => [order.orderNo, order]));
  const reordered = orderedIds.map((orderNo) => orderMap.get(orderNo)).filter(Boolean);
  const today = new Date();
  today.setHours(8, 0, 0, 0);

  reordered.forEach((order, index) => {
    const start = new Date(today);
    start.setDate(today.getDate() + index);
    const end = new Date(start);
    const durationDays = Math.max(1, Math.round((toDate(order.scheduledEnd) - toDate(order.scheduledStart)) / DAY_MS));
    end.setDate(start.getDate() + durationDays);
    const due = new Date(end);
    due.setDate(end.getDate() + 2);

    order.priority = index + 1;
    order.scheduledStart = start.toISOString().split('T')[0];
    order.scheduledEnd = end.toISOString().split('T')[0];
    order.dueDate = due.toISOString().split('T')[0];
  });

  state.workOrders = [...reordered, ...completedOrders];
  return state.workOrders;
}

export function updateOrderStatus(state, orderNo, status) {
  const order = state.workOrders.find((item) => item.orderNo === orderNo);

  if (!order) {
    return null;
  }

  order.status = status;
  order.progress = status === 'planned' ? 0 : status === 'in-progress' ? 65 : 100;

  if (status === 'completed') {
    order.scheduledEnd = new Date().toISOString().split('T')[0];
    const inventoryMap = getInventoryMap(state);
    const finishedItem = inventoryMap.get(order.sku);

    if (finishedItem) {
      finishedItem.onHand += order.quantity;
    }

    state.boms
      .filter((line) => line.parentSku === order.sku)
      .forEach((line) => {
        const component = inventoryMap.get(line.componentSku);
        if (component) {
          component.onHand = Math.max(0, Math.round(component.onHand - line.quantityPer * order.quantity * 0.85));
        }
      });
  }

  return order;
}
