import { useEffect, useMemo, useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AuthAccessSection,
  DashboardHeader,
  GovernanceSection,
  KpiGrid,
  OperationsSection,
  OverviewStrip,
  PerformanceSection,
  PlanningSection,
  SidebarNav
} from './components/dashboardSections';
import { api } from './api';
import { formatAuditLabel, formatCurrency, getFutureDate } from './utils/formatters';
const DEMO_USERS = [
  { username: 'admin', password: 'Admin123!', role: 'Admin - RBAC console' },
  { username: 'planner', password: 'Planner123!', role: 'Planner - full CRUD' },
  { username: 'supervisor', password: 'Supervisor123!', role: 'Supervisor - update and adjust' },
  { username: 'executive', password: 'Executive123!', role: 'Executive - read only' }
];
const SIDEBAR_ITEMS = [
  { id: 'command-center', label: 'Command Center', meta: 'Executive overview and plant health' },
  { id: 'auth-access', label: 'Access & Users', meta: 'Authentication and CRUD controls' },
  { id: 'performance', label: 'Performance', meta: 'Charts, KPIs, and capacity' },
  { id: 'planning', label: 'Planning', meta: 'Scheduling, BOM, and MRP' },
  { id: 'operations', label: 'Operations', meta: 'Inventory, shop floor, and admin' },
  { id: 'governance', label: 'Governance', meta: 'Risks, training, and audit trail' }
];
const THEME_STORAGE_KEY = 'erp-theme';

function getInitialTheme() {
  if (typeof window === 'undefined') {
    return 'dark';
  }

  try {
    const savedTheme = window.localStorage?.getItem(THEME_STORAGE_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      return savedTheme;
    }

    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export default function App() {
  const [dashboard, setDashboard] = useState(null);
  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState({ items: [], alerts: [], adjustments: [], finishedGoods: [], totalSkus: 0 });
  const [shopFloor, setShopFloor] = useState({ workCenters: [], labor: [] });
  const [mrp, setMrp] = useState({ summary: {}, items: [] });
  const [risks, setRisks] = useState([]);
  const [training, setTraining] = useState({ completionRate: 0, nextModule: '', modules: [] });
  const [bomSku, setBomSku] = useState('');
  const [bom, setBom] = useState(null);
  const [capacity, setCapacity] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [user, setUser] = useState(null);
  const [credentials, setCredentials] = useState({ username: 'planner', password: 'Planner123!' });
  const [registrationForm, setRegistrationForm] = useState({
    fullName: 'Alex Newhire',
    username: '',
    password: 'Welcome123!',
    role: 'executive'
  });
  const [workOrderForm, setWorkOrderForm] = useState({
    sku: '',
    quantity: 24,
    workCenter: 'ASSY',
    dueDate: getFutureDate(5),
    customer: 'Contoso Manufacturing',
    rush: false
  });
  const [inventoryForm, setInventoryForm] = useState({ sku: '', quantityDelta: -12, reason: 'Cycle count adjustment' });
  const [riskForm, setRiskForm] = useState({
    title: 'Capacity overload at final assembly',
    severity: 'medium',
    owner: 'Production Control',
    probability: '58%',
    mitigation: 'Shift work to alternate line and review overtime plan.'
  });
  const [loading, setLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState(getInitialTheme);

  const canEdit = Boolean(user && user.role !== 'executive');
  const canDelete = user?.role === 'planner' || user?.role === 'admin';
  const canAdmin = user?.role === 'admin';

  const loadAll = async (silent = false, options = {}) => {
    if (!silent) {
      setLoading(true);
    }

    try {
      setError('');
      const viewerRole = options.viewerRole ?? user?.role ?? null;
      const hasToken = Boolean(api.getToken());
      const auditPromise = hasToken ? api.getAuditLogs(20).catch(() => ({ items: [] })) : Promise.resolve({ items: [] });
      const adminUsersPromise = hasToken && viewerRole === 'admin'
        ? api.getAdminUsers().catch(() => ({ users: [] }))
        : Promise.resolve({ users: [] });
      const [dashboardData, ordersData, inventoryData, shopFloorData, mrpData, riskData, trainingData, auditData, adminData] = await Promise.all([
        api.getDashboard(),
        api.getOrders().catch(() => ({ orders: [] })),
        api.getInventory().catch(() => ({ items: [], alerts: [], adjustments: [], finishedGoods: [], totalSkus: 0 })),
        api.getShopFloor().catch(() => ({ workCenters: [], labor: [] })),
        api.getMrp().catch(() => ({ summary: {}, items: [] })),
        api.getRisks().catch(() => ({ risks: [] })),
        api.getTraining().catch(() => ({ completionRate: 0, nextModule: '', modules: [] })),
        auditPromise,
        adminUsersPromise
      ]);

      setDashboard(dashboardData);
      setOrders(ordersData.orders);
      setInventory(inventoryData);
      setShopFloor(shopFloorData);
      setMrp(mrpData);
      setRisks(riskData.risks);
      setTraining(trainingData);
      setAuditLogs(auditData.items || []);
      setAdminUsers(adminData.users || []);

      const initialSku = bomSku || inventoryData.finishedGoods?.[0]?.sku || ordersData.orders?.[0]?.sku;
      if (initialSku) {
        setBomSku(initialSku);
      }

      setWorkOrderForm((current) => ({
        ...current,
        sku: current.sku || inventoryData.finishedGoods?.[0]?.sku || '',
        workCenter: current.workCenter || shopFloorData.workCenters?.[0]?.code || 'ASSY'
      }));

      setInventoryForm((current) => ({
        ...current,
        sku: current.sku || inventoryData.items?.[0]?.sku || inventoryData.alerts?.[0]?.sku || ''
      }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    void loadAll();

    if (!api.getToken()) {
      return;
    }

    setAuthBusy(true);
    api
      .getCurrentUser()
      .then(async ({ user: currentUser }) => {
        setUser(currentUser);
        await loadAll(true, { viewerRole: currentUser.role });
      })
      .catch(() => {
        api.clearToken();
        setUser(null);
      })
      .finally(() => setAuthBusy(false));
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme;
      document.documentElement.style.colorScheme = theme;
    }

    try {
      if (typeof window !== 'undefined') {
        window.localStorage?.setItem(THEME_STORAGE_KEY, theme);
      }
    } catch {
      // Ignore storage access issues in restricted browser contexts.
    }
  }, [theme]);

  useEffect(() => {
    if (!bomSku) {
      return;
    }

    api.getBom(bomSku).then(setBom).catch((requestError) => setError(requestError.message));
  }, [bomSku]);

  useEffect(() => {
    const source = new EventSource('/api/capacity/stream');

    source.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      setCapacity(payload.capacity || []);
    };

    source.onerror = () => {
      source.close();
    };

    return () => source.close();
  }, []);

  const openOrders = useMemo(
    () => orders.filter((order) => order.status !== 'completed').sort((left, right) => left.priority - right.priority),
    [orders]
  );

  const baseDate = openOrders[0]?.scheduledStart || new Date().toISOString().split('T')[0];
  const capacityData = capacity.length ? capacity : shopFloor.workCenters;
  const statusData = dashboard
    ? [
        { name: 'Planned', value: dashboard.summary.orderCounts.planned },
        { name: 'In Progress', value: dashboard.summary.orderCounts.inProgress },
        { name: 'Completed', value: dashboard.summary.orderCounts.completed }
      ]
    : [];
  const laborTrend = (shopFloor.labor || []).slice(0, 8).map((entry) => ({
    name: entry.employee.split(' ')[0],
    hours: entry.hours,
    efficiency: entry.efficiency
  }));
  const shortageHotList = (mrp.items || []).filter((item) => item.shortage > 0).slice(0, 6);
  const latestAuditLogs = auditLogs.slice(0, 8);
  const performanceTrend = Array.from({ length: 6 }, (_, index) => ({
    bucket: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][index],
    otif: Math.max(82, Math.min(100, (dashboard?.summary.otif ?? 92) - 4 + index * 1.8)),
    capacity: Math.max(68, Math.min(99, (dashboard?.summary.capacityUtilization ?? 80) - 6 + index * 2.1)),
    turns: Number(((dashboard?.summary.inventoryTurns ?? 6.8) - 0.6 + index * 0.12).toFixed(2)),
    target: 95
  }));
  const activeOrderCount = orders.filter((order) => order.status !== 'completed').length;
  const rushOrderCount = orders.filter((order) => order.rush && order.status !== 'completed').length;
  const constrainedCenters = capacityData.filter((center) => Number(center.utilization ?? 0) >= 85 || /over/i.test(String(center.status || ''))).length;
  const criticalRiskCount = risks.filter((risk) => risk.severity === 'high' && !/closed/i.test(String(risk.status || ''))).length;
  const topShortage = shortageHotList[0];
  const topRisk = risks[0];
  const nextTraining = training.modules?.[0];
  const heroHighlights = [
    { label: `${activeOrderCount} active orders`, tone: 'blue' },
    { label: `${rushOrderCount} rush jobs`, tone: 'amber' },
    { label: `${criticalRiskCount} critical risks`, tone: criticalRiskCount ? 'red' : 'green' },
    { label: user ? `${user.role} session` : 'guest preview', tone: 'purple' },
    { label: 'PostgreSQL live', tone: 'green' }
  ];
  const overviewCards = [
    {
      title: 'Plant pulse',
      accent: 'blue',
      value: `${dashboard?.summary.capacityUtilization ?? 0}%`,
      detail: constrainedCenters
        ? `${constrainedCenters} work center${constrainedCenters > 1 ? 's' : ''} needs load balancing.`
        : 'All work centers are within the planned utilization band.'
    },
    {
      title: 'Material watch',
      accent: 'amber',
      value: topShortage ? `${topShortage.shortage} pcs` : 'Stable',
      detail: topShortage
        ? `${topShortage.sku} is the top shortage and may require an expedite.`
        : 'No critical shortages are currently flagged by MRP.'
    },
    {
      title: 'Leadership focus',
      accent: 'purple',
      value: topRisk ? formatAuditLabel(topRisk.status) : 'Clear',
      detail: topRisk
        ? topRisk.title
        : 'No open strategic risks are waiting for review.'
    },
    {
      title: 'Learning queue',
      accent: 'green',
      value: nextTraining ? `${nextTraining.completion}% complete` : 'Up to date',
      detail: nextTraining
        ? `${nextTraining.title} is the next recommended coaching module.`
        : 'Training compliance is fully current.'
    }
  ];
  const chartTextColor = theme === 'light' ? '#4a607b' : '#bcd0ee';
  const chartGridColor = theme === 'light' ? '#d8e2ef' : '#22314a';

  const ensureWritableAccess = () => {
    if (!user) {
      setError('Sign in with the admin, planner, or supervisor demo account to update schedules, inventory, or risks.');
      return false;
    }

    if (user.role === 'executive') {
      setError('The executive role is read-only in this demo. Use the admin, planner, or supervisor account for CRUD actions.');
      return false;
    }

    return true;
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setAuthBusy(true);

    try {
      setError('');
      const result = await api.login(credentials.username, credentials.password);
      setUser(result.user);
      await loadAll(true, { viewerRole: result.user.role });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setAuthBusy(true);

    try {
      setError('');
      const result = await api.register(registrationForm);
      setUser(result.user);
      setCredentials({ username: registrationForm.username, password: registrationForm.password });
      await loadAll(true, { viewerRole: result.user.role });
      setRegistrationForm({
        fullName: 'Alex Newhire',
        username: '',
        password: 'Welcome123!',
        role: 'executive'
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    api.clearToken();
    setUser(null);
    setAuditLogs([]);
    setAdminUsers([]);
  };

  const handleStatusUpdate = async (orderNo, status) => {
    if (!ensureWritableAccess()) {
      return;
    }

    try {
      await api.updateOrderStatus(orderNo, status);
      await loadAll(true);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const handleDeleteOrder = async (orderNo) => {
    if (!canDelete) {
      setError('Only the admin or planner demo role can delete work orders.');
      return;
    }

    try {
      await api.deleteWorkOrder(orderNo);
      await loadAll(true);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    if (!ensureWritableAccess()) {
      return;
    }

    const oldIndex = openOrders.findIndex((order) => order.orderNo === active.id);
    const newIndex = openOrders.findIndex((order) => order.orderNo === over.id);
    const reordered = arrayMove(openOrders, oldIndex, newIndex);
    const completed = orders.filter((order) => order.status === 'completed');

    setOrders([...reordered.map((order, index) => ({ ...order, priority: index + 1 })), ...completed]);

    try {
      await api.resequenceOrders(reordered.map((order) => order.orderNo));
      await loadAll(true);
    } catch (requestError) {
      setError(requestError.message);
      void loadAll(true);
    }
  };

  const handleCreateOrder = async (event) => {
    event.preventDefault();

    if (!ensureWritableAccess()) {
      return;
    }

    try {
      await api.createWorkOrder(workOrderForm);
      await loadAll(true);
      setWorkOrderForm((current) => ({ ...current, quantity: 24, rush: false, dueDate: getFutureDate(5) }));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const handleInventoryAdjust = async (event) => {
    event.preventDefault();

    if (!ensureWritableAccess()) {
      return;
    }

    try {
      await api.adjustInventory(inventoryForm.sku, {
        quantityDelta: Number(inventoryForm.quantityDelta),
        reason: inventoryForm.reason
      });
      await loadAll(true);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const handleCreateRisk = async (event) => {
    event.preventDefault();

    if (!ensureWritableAccess()) {
      return;
    }

    try {
      await api.createRisk(riskForm);
      await loadAll(true);
      setRiskForm((current) => ({ ...current, title: '' }));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const handleRiskStatus = async (riskId, status) => {
    if (!ensureWritableAccess()) {
      return;
    }

    try {
      await api.updateRisk(riskId, { status });
      await loadAll(true);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const handleDeleteRisk = async (riskId) => {
    if (!canDelete) {
      setError('Only the admin or planner demo role can delete risks.');
      return;
    }

    try {
      await api.deleteRisk(riskId);
      await loadAll(true, { viewerRole: user?.role });
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const handleAdminUserChange = async (userId, patch) => {
    if (!canAdmin) {
      setError('Sign in as the admin demo account to manage user roles and access.');
      return;
    }

    try {
      await api.updateAdminUser(userId, patch);
      await loadAll(true, { viewerRole: user?.role });
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const exportPdf = () => {
    if (!dashboard) {
      return;
    }

    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('Manufacturing ERP Simulator - Stakeholder Status Report', 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated ${new Date().toLocaleString()}`, 14, 25);
    doc.text(dashboard.stakeholderStatus.headline, 14, 32);

    autoTable(doc, {
      startY: 38,
      head: [['Metric', 'Value']],
      body: [
        ['OTIF', `${dashboard.summary.otif}%`],
        ['Inventory Turns', dashboard.summary.inventoryTurns],
        ['Capacity Utilization', `${dashboard.summary.capacityUtilization}%`],
        ['Reorder Alerts', dashboard.summary.reorderAlerts],
        ['WIP Value', formatCurrency(dashboard.summary.wipValue)]
      ]
    });

    const nextY = doc.lastAutoTable?.finalY ? doc.lastAutoTable.finalY + 8 : 70;
    autoTable(doc, {
      startY: nextY,
      head: [['Risk', 'Severity', 'Owner', 'Status']],
      body: risks.slice(0, 6).map((risk) => [risk.title, risk.severity, risk.owner, risk.status])
    });

    doc.save('stakeholder-status-report.pdf');
  };

  if (loading && !dashboard) {
    return <div className="loading-state">Loading manufacturing ERP simulator…</div>;
  }

  if (!dashboard) {
    return (
      <div className="loading-state">
        <div className="empty-state-card">
          <strong>Unable to load the ERP dashboard.</strong>
          <p>{error || 'The UI started, but the live data feed is not ready yet.'}</p>
          <button type="button" className="primary-button" onClick={() => void loadAll()}>
            Retry loading
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="dashboard-layout">
        <SidebarNav items={SIDEBAR_ITEMS} user={user} topShortage={topShortage} />

        <main className="dashboard-content">
          <DashboardHeader
            dashboard={dashboard}
            heroHighlights={heroHighlights}
            theme={theme}
            setTheme={setTheme}
            onRefresh={() => void loadAll()}
            onExportPdf={exportPdf}
          />

          {error ? <div className="error-banner">⚠️ {error}</div> : null}

          <OverviewStrip overviewCards={overviewCards} />
          <KpiGrid summary={dashboard?.summary} />

          <AuthAccessSection
            user={user}
            authBusy={authBusy}
            credentials={credentials}
            setCredentials={setCredentials}
            handleLogin={handleLogin}
            handleLogout={handleLogout}
            registrationForm={registrationForm}
            setRegistrationForm={setRegistrationForm}
            handleRegister={handleRegister}
            canEdit={canEdit}
            workOrderForm={workOrderForm}
            setWorkOrderForm={setWorkOrderForm}
            capacityData={capacityData}
            inventory={inventory}
            handleCreateOrder={handleCreateOrder}
            inventoryForm={inventoryForm}
            setInventoryForm={setInventoryForm}
            handleInventoryAdjust={handleInventoryAdjust}
            riskForm={riskForm}
            setRiskForm={setRiskForm}
            handleCreateRisk={handleCreateRisk}
            demoUsers={DEMO_USERS}
          />

          <PerformanceSection
            dashboard={dashboard}
            statusData={statusData}
            performanceTrend={performanceTrend}
            capacityData={capacityData}
            chartGridColor={chartGridColor}
            chartTextColor={chartTextColor}
          />

          <PlanningSection
            openOrders={openOrders}
            canEdit={canEdit}
            canDelete={canDelete}
            onDeleteOrder={handleDeleteOrder}
            onStatusChange={handleStatusUpdate}
            onDragEnd={handleDragEnd}
            baseDate={baseDate}
            inventory={inventory}
            bom={bom}
            bomSku={bomSku}
            setBomSku={setBomSku}
            shortageHotList={shortageHotList}
          />

          <OperationsSection
            canAdmin={canAdmin}
            adminUsers={adminUsers}
            handleAdminUserChange={handleAdminUserChange}
            inventory={inventory}
            capacityData={capacityData}
            laborTrend={laborTrend}
            chartGridColor={chartGridColor}
            chartTextColor={chartTextColor}
          />

          <GovernanceSection
            risks={risks}
            handleRiskStatus={handleRiskStatus}
            handleDeleteRisk={handleDeleteRisk}
            canEdit={canEdit}
            canDelete={canDelete}
            training={training}
            user={user}
            latestAuditLogs={latestAuditLogs}
          />
        </main>
      </div>
    </div>
  );
}

