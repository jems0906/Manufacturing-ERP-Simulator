import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatAuditLabel, formatCurrency, formatShortDate, formatTimestamp } from '../utils/formatters';

const STATUS_COLORS = ['#5aa1ff', '#f7c948', '#2ecc71'];
const DAY_MS = 24 * 60 * 60 * 1000;

export function SidebarNav({ items, user, topShortage }) {
  return (
    <aside className="sidebar-nav">
      <div className="sidebar-card">
        <p className="eyebrow">Navigation</p>
        <h2>ERP cockpit</h2>
        <p className="helper-text">Jump across the simulator like a real operations workspace.</p>
      </div>

      <nav className="sidebar-links" aria-label="Dashboard sections">
        {items.map((item) => (
          <a key={item.id} href={`#${item.id}`} className="sidebar-link">
            <strong>{item.label}</strong>
            <span>{item.meta}</span>
          </a>
        ))}
      </nav>

      <div className="sidebar-card sidebar-status-card">
        <span className="sidebar-status-label">Current session</span>
        <strong>{user ? `${user.fullName} (${user.role})` : 'Guest preview'}</strong>
        <p>{topShortage ? `Top shortage: ${topShortage.sku}` : 'No urgent shortage is currently flagged.'}</p>
      </div>
    </aside>
  );
}

export function DashboardHeader({ dashboard, heroHighlights, theme, setTheme, onRefresh, onExportPdf }) {
  return (
    <header id="command-center" className="hero-card">
      <div className="hero-main">
        <p className="eyebrow">Manufacturing ERP Simulator</p>
        <h1>SyteLine-style production, inventory, scheduling, and executive control</h1>
        <p className="subcopy">
          A cleaner operations cockpit for work orders, BOM cost rollups, MRP exceptions, capacity planning, audit visibility, and secure role-based actions.
        </p>
        <div className="hero-pill-row">
          {heroHighlights.map((highlight) => (
            <span key={highlight.label} className={`hero-pill tone-${highlight.tone}`}>
              {highlight.label}
            </span>
          ))}
        </div>
      </div>

      <div className="hero-side-panel">
        <div className="hero-side-card">
          <span>Today&apos;s headline</span>
          <strong>{dashboard?.stakeholderStatus.headline || 'Operations are on plan.'}</strong>
          <p>{dashboard?.stakeholderStatus.recommendation || 'Monitor load, replenishment, and customer commitments.'}</p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="ghost-button theme-toggle"
            onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
            aria-pressed={theme === 'light'}
          >
            {theme === 'dark' ? '☀️ Light mode' : '🌙 Dark mode'}
          </button>
          <button type="button" className="ghost-button" onClick={onRefresh}>
            Refresh data
          </button>
          <button type="button" className="primary-button" onClick={onExportPdf}>
            Export PDF report
          </button>
        </div>
      </div>
    </header>
  );
}

export function OverviewStrip({ overviewCards }) {
  return (
    <section className="overview-strip">
      {overviewCards.map((card) => (
        <article key={card.title} className={`spotlight-card accent-${card.accent}`}>
          <span>{card.title}</span>
          <strong>{card.value}</strong>
          <p>{card.detail}</p>
        </article>
      ))}
    </section>
  );
}

export function KpiGrid({ summary }) {
  return (
    <section className="metric-grid">
      <MetricCard label="OTIF" value={`${summary?.otif ?? 0}%`} note="Customer ship performance" tone="green" />
      <MetricCard label="Inventory Turns" value={summary?.inventoryTurns ?? 0} note="Rolling annualized velocity" tone="blue" />
      <MetricCard label="Capacity Utilization" value={`${summary?.capacityUtilization ?? 0}%`} note="Planned load vs available hours" tone="amber" />
      <MetricCard label="Reorder Alerts" value={summary?.reorderAlerts ?? 0} note="Items below reorder point" tone="red" />
      <MetricCard label="WIP Value" value={formatCurrency(summary?.wipValue ?? 0)} note="Open order value across the plant" tone="purple" />
    </section>
  );
}

export function AuthAccessSection({
  user,
  authBusy,
  credentials,
  setCredentials,
  handleLogin,
  handleLogout,
  registrationForm,
  setRegistrationForm,
  handleRegister,
  canEdit,
  workOrderForm,
  setWorkOrderForm,
  capacityData,
  inventory,
  handleCreateOrder,
  inventoryForm,
  setInventoryForm,
  handleInventoryAdjust,
  riskForm,
  setRiskForm,
  handleCreateRisk,
  demoUsers
}) {
  return (
    <div id="auth-access" className="dashboard-grid two-column">
      <Section title="Authentication and registration" subtitle="Sign in with seeded users or register a new account for the demo">
        <div className="quick-actions-grid auth-panels">
          <div className="session-card">
            {user ? (
              <>
                <div className="user-chip">
                  <strong>{user.fullName}</strong>
                  <span>{user.role}</span>
                </div>
                <p className="helper-text">Signed in with token-backed access. Planner and supervisor can write changes; executive remains read-only.</p>
                <button type="button" className="ghost-button" onClick={handleLogout}>
                  Sign out
                </button>
              </>
            ) : (
              <form className="auth-form" onSubmit={handleLogin}>
                <div className="form-grid compact-grid">
                  <label>
                    Username
                    <input
                      value={credentials.username}
                      onChange={(event) => setCredentials((current) => ({ ...current, username: event.target.value }))}
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      value={credentials.password}
                      onChange={(event) => setCredentials((current) => ({ ...current, password: event.target.value }))}
                    />
                  </label>
                </div>
                <button type="submit" className="primary-button" disabled={authBusy}>
                  {authBusy ? 'Signing in…' : 'Sign in'}
                </button>
                <div className="demo-user-list">
                  {demoUsers.map((demoUser) => (
                    <button
                      key={demoUser.username}
                      type="button"
                      className="demo-user-button"
                      onClick={() => setCredentials({ username: demoUser.username, password: demoUser.password })}
                    >
                      {demoUser.role}
                    </button>
                  ))}
                </div>
              </form>
            )}
          </div>

          <form className="crud-form" onSubmit={handleRegister}>
            <h3>Register new user</h3>
            <div className="form-grid compact-grid">
              <label>
                Full name
                <input
                  value={registrationForm.fullName}
                  onChange={(event) => setRegistrationForm((current) => ({ ...current, fullName: event.target.value }))}
                />
              </label>
              <label>
                Username
                <input
                  value={registrationForm.username}
                  onChange={(event) => setRegistrationForm((current) => ({ ...current, username: event.target.value }))}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={registrationForm.password}
                  onChange={(event) => setRegistrationForm((current) => ({ ...current, password: event.target.value }))}
                />
              </label>
              <label>
                Role
                <select
                  value={registrationForm.role}
                  onChange={(event) => setRegistrationForm((current) => ({ ...current, role: event.target.value }))}
                >
                  <option value="executive">executive</option>
                  <option value="supervisor">supervisor</option>
                  <option value="planner">planner</option>
                </select>
              </label>
            </div>
            <button type="submit" className="primary-button" disabled={authBusy}>
              {authBusy ? 'Creating account…' : 'Register and sign in'}
            </button>
            <p className="helper-text">Each registration writes to the user store and generates an audit log entry.</p>
          </form>
        </div>
      </Section>

      <Section title="Authenticated CRUD workspace" subtitle="Create work orders, adjust inventory, and manage live risks">
        <div className="quick-actions-grid">
          <form className="crud-form" onSubmit={handleCreateOrder}>
            <h3>Create work order</h3>
            <div className="form-grid compact-grid">
              <label>
                Finished good
                <select
                  value={workOrderForm.sku}
                  onChange={(event) => setWorkOrderForm((current) => ({ ...current, sku: event.target.value }))}
                >
                  {(inventory.finishedGoods || []).map((item) => (
                    <option key={item.sku} value={item.sku}>
                      {item.sku}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Qty
                <input
                  type="number"
                  min="1"
                  value={workOrderForm.quantity}
                  onChange={(event) => setWorkOrderForm((current) => ({ ...current, quantity: Number(event.target.value) }))}
                />
              </label>
              <label>
                Work center
                <select
                  value={workOrderForm.workCenter}
                  onChange={(event) => setWorkOrderForm((current) => ({ ...current, workCenter: event.target.value }))}
                >
                  {capacityData.map((center) => (
                    <option key={center.code} value={center.code}>
                      {center.code}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Due date
                <input
                  type="date"
                  value={workOrderForm.dueDate}
                  onChange={(event) => setWorkOrderForm((current) => ({ ...current, dueDate: event.target.value }))}
                />
              </label>
            </div>
            <label>
              Customer
              <input
                value={workOrderForm.customer}
                onChange={(event) => setWorkOrderForm((current) => ({ ...current, customer: event.target.value }))}
              />
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={workOrderForm.rush}
                onChange={(event) => setWorkOrderForm((current) => ({ ...current, rush: event.target.checked }))}
              />
              Rush order
            </label>
            <button type="submit" className="primary-button" disabled={!canEdit}>
              Create order
            </button>
          </form>

          <form className="crud-form" onSubmit={handleInventoryAdjust}>
            <h3>Inventory adjustment</h3>
            <label>
              SKU
              <select
                value={inventoryForm.sku}
                onChange={(event) => setInventoryForm((current) => ({ ...current, sku: event.target.value }))}
              >
                {(inventory.items || []).map((item) => (
                  <option key={item.sku} value={item.sku}>
                    {item.sku}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity delta
              <input
                type="number"
                value={inventoryForm.quantityDelta}
                onChange={(event) => setInventoryForm((current) => ({ ...current, quantityDelta: Number(event.target.value) }))}
              />
            </label>
            <label>
              Reason
              <input
                value={inventoryForm.reason}
                onChange={(event) => setInventoryForm((current) => ({ ...current, reason: event.target.value }))}
              />
            </label>
            <button type="submit" className="primary-button" disabled={!canEdit}>
              Apply adjustment
            </button>
          </form>

          <form className="crud-form" onSubmit={handleCreateRisk}>
            <h3>Create risk</h3>
            <label>
              Title
              <input value={riskForm.title} onChange={(event) => setRiskForm((current) => ({ ...current, title: event.target.value }))} />
            </label>
            <div className="form-grid compact-grid">
              <label>
                Severity
                <select
                  value={riskForm.severity}
                  onChange={(event) => setRiskForm((current) => ({ ...current, severity: event.target.value }))}
                >
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                </select>
              </label>
              <label>
                Probability
                <input
                  value={riskForm.probability}
                  onChange={(event) => setRiskForm((current) => ({ ...current, probability: event.target.value }))}
                />
              </label>
            </div>
            <label>
              Owner
              <input value={riskForm.owner} onChange={(event) => setRiskForm((current) => ({ ...current, owner: event.target.value }))} />
            </label>
            <label>
              Mitigation
              <input
                value={riskForm.mitigation}
                onChange={(event) => setRiskForm((current) => ({ ...current, mitigation: event.target.value }))}
              />
            </label>
            <button type="submit" className="primary-button" disabled={!canEdit}>
              Add risk
            </button>
          </form>
        </div>
      </Section>
    </div>
  );
}

export function PerformanceSection({ dashboard, statusData, performanceTrend, capacityData, chartGridColor, chartTextColor }) {
  return (
    <div id="performance" className="dashboard-grid two-column">
      <Section title="Executive order mix and performance trend" subtitle={dashboard?.stakeholderStatus.recommendation}>
        <div className="chart-stack">
          <div className="chart-card-inner">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" outerRadius={90} innerRadius={48}>
                  {statusData.map((entry, index) => (
                    <Cell key={entry.name} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-card-inner">
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={performanceTrend}>
                <defs>
                  <linearGradient id="capacityFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#5aa1ff" stopOpacity="0.55" />
                    <stop offset="100%" stopColor="#5aa1ff" stopOpacity="0.05" />
                  </linearGradient>
                  <linearGradient id="otifFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#2ecc71" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#2ecc71" stopOpacity="0.05" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                <XAxis dataKey="bucket" tick={{ fill: chartTextColor, fontSize: 10 }} />
                <YAxis tick={{ fill: chartTextColor }} domain={[60, 100]} />
                <Tooltip />
                <Legend />
                <ReferenceLine y={95} stroke="#f7c948" strokeDasharray="4 4" label="Target" />
                <Area type="monotone" dataKey="capacity" stroke="#5aa1ff" fill="url(#capacityFill)" strokeWidth={2} name="Capacity %" />
                <Area type="monotone" dataKey="otif" stroke="#2ecc71" fill="url(#otifFill)" strokeWidth={2} name="OTIF %" />
                <Line type="monotone" dataKey="turns" stroke="#c7a7ff" strokeWidth={2} name="Inventory turns" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Section>

      <Section title="Real-time capacity planning" subtitle="Live work center utilization stream">
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={capacityData}>
            <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
            <XAxis dataKey="code" tick={{ fill: chartTextColor }} />
            <YAxis tick={{ fill: chartTextColor }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="scheduledHours" name="Scheduled hrs" fill="#5aa1ff" radius={[6, 6, 0, 0]} />
            <Bar dataKey="availableHours" name="Available hrs" fill="#2ecc71" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="tag-row">
          {capacityData.map((center) => (
            <span key={center.code} className={`util-tag ${center.status.toLowerCase()}`}>
              {center.code}: {center.utilization}% {center.status}
            </span>
          ))}
        </div>
      </Section>
    </div>
  );
}

export function PlanningSection({
  openOrders,
  canEdit,
  canDelete,
  onDeleteOrder,
  onStatusChange,
  onDragEnd,
  baseDate,
  inventory,
  bom,
  bomSku,
  setBomSku,
  shortageHotList
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  return (
    <div id="planning" className="dashboard-grid two-column">
      <Section title="Drag-and-drop production scheduling" subtitle="Authenticated planners can resequence and close work orders">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={openOrders.map((order) => order.orderNo)} strategy={verticalListSortingStrategy}>
            <div className="order-list">
              {openOrders.slice(0, 10).map((order) => (
                <SortableOrderItem
                  key={order.orderNo}
                  order={order}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  onDelete={onDeleteOrder}
                  onStatusChange={onStatusChange}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>

        <div className="gantt-wrapper">
          <div className="gantt-header">
            {Array.from({ length: 10 }, (_, index) => (
              <span key={index}>D+{index}</span>
            ))}
          </div>
          <div className="gantt-body">
            {openOrders.slice(0, 7).map((order) => (
              <GanttRow key={`gantt-${order.orderNo}`} order={order} baseDate={baseDate} />
            ))}
          </div>
        </div>
      </Section>

      <Section title="BOM viewer and MRP hot list" subtitle="Inspect cost rollups and material shortages">
        <div className="bom-controls">
          <label htmlFor="bom-select">Finished good</label>
          <select id="bom-select" value={bomSku} onChange={(event) => setBomSku(event.target.value)}>
            {(inventory.finishedGoods || []).map((item) => (
              <option key={item.sku} value={item.sku}>
                {item.sku} - {item.description}
              </option>
            ))}
          </select>
        </div>

        {bom ? (
          <div className="bom-summary">
            <div className="bom-metrics">
              <div>
                <span>Material</span>
                <strong>{formatCurrency(bom.totals.materialCost)}</strong>
              </div>
              <div>
                <span>Labor</span>
                <strong>{formatCurrency(bom.totals.laborCost)}</strong>
              </div>
              <div>
                <span>Total cost</span>
                <strong>{formatCurrency(bom.totals.totalCost)}</strong>
              </div>
            </div>

            <div className="table-wrap compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Component</th>
                    <th>Qty / parent</th>
                    <th>Unit cost</th>
                    <th>Extended</th>
                  </tr>
                </thead>
                <tbody>
                  {bom.components.slice(0, 8).map((component) => (
                    <tr key={`${component.parentSku}-${component.componentSku}`}>
                      <td>{component.componentSku}</td>
                      <td>{component.quantityPer}</td>
                      <td>{formatCurrency(component.unitCost)}</td>
                      <td>{formatCurrency(component.extendedCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        <h4 className="subsection-title">MRP expedite list</h4>
        <div className="table-wrap compact-table">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Shortage</th>
                <th>Reorder</th>
                <th>Supplier</th>
              </tr>
            </thead>
            <tbody>
              {shortageHotList.map((item) => (
                <tr key={item.sku}>
                  <td>{item.sku}</td>
                  <td className="danger-cell">{item.shortage}</td>
                  <td>{item.recommendedOrderQty}</td>
                  <td>{item.supplier}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

export function OperationsSection({
  canAdmin,
  adminUsers,
  handleAdminUserChange,
  inventory,
  capacityData,
  laborTrend,
  chartGridColor,
  chartTextColor
}) {
  return (
    <div id="operations" className="dashboard-grid two-column">
      <Section title="RBAC admin console" subtitle={canAdmin ? 'Manage role assignments and account activation.' : 'Sign in as admin (`admin` / `Admin123!`) to manage access.'}>
        {canAdmin ? (
          <div className="table-wrap compact-table">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last login</th>
                  <th>Access</th>
                </tr>
              </thead>
              <tbody>
                {adminUsers.map((managedUser) => (
                  <tr key={managedUser.id}>
                    <td>
                      <strong>{managedUser.fullName}</strong>
                      <div className="helper-text">{managedUser.username}</div>
                    </td>
                    <td>
                      <select
                        value={managedUser.role}
                        onChange={(event) => handleAdminUserChange(managedUser.id, { role: event.target.value })}
                      >
                        <option value="admin">admin</option>
                        <option value="planner">planner</option>
                        <option value="supervisor">supervisor</option>
                        <option value="executive">executive</option>
                      </select>
                    </td>
                    <td>{managedUser.isActive ? 'Active' : 'Suspended'}</td>
                    <td>{managedUser.lastLogin ? formatTimestamp(managedUser.lastLogin) : 'Never'}</td>
                    <td>
                      <button
                        type="button"
                        className={managedUser.isActive ? 'danger-button' : 'ghost-button'}
                        onClick={() => handleAdminUserChange(managedUser.id, { isActive: !managedUser.isActive })}
                      >
                        {managedUser.isActive ? 'Suspend' : 'Reactivate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="session-card">
            <p className="helper-text">The admin console lets you change roles, suspend accounts, and review who can access each area of the ERP simulator.</p>
          </div>
        )}
      </Section>

      <Section title={`Inventory control (${inventory.totalSkus} SKUs)`} subtitle="Automated reorder points plus authenticated stock adjustments">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Description</th>
                <th>On hand</th>
                <th>ROP</th>
                <th>Suggested order</th>
              </tr>
            </thead>
            <tbody>
              {(inventory.items || []).slice(0, 10).map((item) => (
                <tr key={item.sku} className={item.onHand <= item.reorderPoint ? 'row-alert' : ''}>
                  <td>{item.sku}</td>
                  <td>{item.description}</td>
                  <td>{item.onHand}</td>
                  <td>{item.reorderPoint}</td>
                  <td>{item.reorderQty}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mini-list">
          <h4 className="subsection-title">Recent stock adjustments</h4>
          {(inventory.adjustments || []).length ? (
            inventory.adjustments.map((adjustment) => (
              <div key={adjustment.id} className="mini-list-item">
                <strong>{adjustment.sku}</strong>
                <span>{adjustment.quantityDelta > 0 ? '+' : ''}{adjustment.quantityDelta} • {adjustment.reason}</span>
              </div>
            ))
          ) : (
            <p className="helper-text">No adjustments have been logged yet.</p>
          )}
        </div>
      </Section>

      <Section title="Shop floor control" subtitle="Work centers and labor tracking">
        <div className="shop-floor-grid">
          <div className="table-wrap compact-table">
            <table>
              <thead>
                <tr>
                  <th>Center</th>
                  <th>Queue hrs</th>
                  <th>Operators</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {capacityData.map((center) => (
                  <tr key={center.code}>
                    <td>{center.name}</td>
                    <td>{center.queueHours}</td>
                    <td>{center.operators}</td>
                    <td>{center.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={laborTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
              <XAxis dataKey="name" tick={{ fill: chartTextColor }} />
              <YAxis tick={{ fill: chartTextColor }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="hours" stroke="#67d1ff" strokeWidth={3} />
              <Line type="monotone" dataKey="efficiency" stroke="#2ecc71" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Section>
    </div>
  );
}

export function GovernanceSection({
  risks,
  handleRiskStatus,
  handleDeleteRisk,
  canEdit,
  canDelete,
  training,
  user,
  latestAuditLogs
}) {
  return (
    <div id="governance" className="dashboard-grid two-column">
      <Section title="Risk register" subtitle="Supply, capacity, and change-management watch list with protected updates">
        <div className="table-wrap compact-table">
          <table>
            <thead>
              <tr>
                <th>Risk</th>
                <th>Severity</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {risks.map((risk) => (
                <tr key={risk.id}>
                  <td>{risk.title}</td>
                  <td>
                    <span className={`severity-pill ${risk.severity}`}>{risk.severity}</span>
                  </td>
                  <td>{risk.owner}</td>
                  <td>{risk.status}</td>
                  <td>
                    <div className="inline-actions">
                      <button type="button" onClick={() => handleRiskStatus(risk.id, 'Mitigating')} disabled={!canEdit}>
                        Mitigate
                      </button>
                      <button type="button" onClick={() => handleRiskStatus(risk.id, 'Closed')} disabled={!canEdit}>
                        Close
                      </button>
                      {risk.id.startsWith('RISK-') ? (
                        <button type="button" className="danger-button" onClick={() => handleDeleteRisk(risk.id)} disabled={!canDelete}>
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Workshop training and audit history" subtitle={user ? 'Recent secured events are shown below the training modules.' : 'Sign in to review the audit trail.'}>
        <div className="training-list">
          {(training.modules || []).map((module) => (
            <article key={module.id} className="training-card">
              <div className="training-topline">
                <strong>{module.title}</strong>
                <span>{module.durationMinutes} min</span>
              </div>
              <p>{module.audience}</p>
              <div className="progress-bar">
                <span style={{ width: `${module.completion}%` }} />
              </div>
              <ul>
                {module.objectives.map((objective) => (
                  <li key={objective}>{objective}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <h4 className="subsection-title">Audit history</h4>
        {user ? (
          <div className="table-wrap compact-table">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Event</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {latestAuditLogs.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatTimestamp(entry.createdAt)}</td>
                    <td>{entry.actor}</td>
                    <td>{formatAuditLabel(entry.eventType)}</td>
                    <td>{entry.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="helper-text">Authenticate to view the audit history screen.</p>
        )}
      </Section>
    </div>
  );
}

function MetricCard({ label, value, tone, note }) {
  return (
    <article className={`metric-card tone-${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {note ? <small>{note}</small> : null}
    </article>
  );
}

function Section({ title, subtitle, children }) {
  return (
    <section className="panel-card">
      <div className="section-heading">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function SortableOrderItem({ order, canEdit, canDelete, onDelete, onStatusChange }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: order.orderNo });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };
  const dragBindings = canEdit ? { ...attributes, ...listeners } : {};

  return (
    <article ref={setNodeRef} style={style} className={`order-card ${canEdit ? 'can-drag' : 'read-only-card'}`} {...dragBindings}>
      <div className="order-header-row">
        <div>
          <strong>{order.orderNo}</strong>
          <p>
            {order.sku} • {order.quantity} units
          </p>
        </div>
        <StatusPill status={order.status} />
      </div>
      <p>{order.itemDescription}</p>
      <div className="order-meta">
        <span>{order.workCenter}</span>
        <span>
          {formatShortDate(order.scheduledStart)} → {formatShortDate(order.dueDate)}
        </span>
      </div>
      <div className="action-row">
        <button type="button" onClick={() => onStatusChange(order.orderNo, 'planned')} disabled={!canEdit}>
          Plan
        </button>
        <button type="button" onClick={() => onStatusChange(order.orderNo, 'in-progress')} disabled={!canEdit}>
          Start
        </button>
        <button type="button" onClick={() => onStatusChange(order.orderNo, 'completed')} disabled={!canEdit}>
          Complete
        </button>
        {order.status === 'planned' ? (
          <button type="button" className="danger-button" onClick={() => onDelete(order.orderNo)} disabled={!canDelete}>
            Delete
          </button>
        ) : null}
      </div>
    </article>
  );
}

function StatusPill({ status }) {
  return <span className={`status-pill ${status}`}>{status}</span>;
}

function GanttRow({ order, baseDate }) {
  const start = new Date(`${order.scheduledStart}T08:00:00`);
  const end = new Date(`${order.scheduledEnd}T08:00:00`);
  const anchor = new Date(`${baseDate}T08:00:00`);
  const offsetDays = Math.max(0, Math.round((start - anchor) / DAY_MS));
  const durationDays = Math.max(1, Math.round((end - start) / DAY_MS) + 1);
  const left = (offsetDays / 10) * 100;
  const width = Math.min((durationDays / 10) * 100, 100 - left);

  return (
    <div className="gantt-row">
      <span className="gantt-label">{order.orderNo}</span>
      <div className="gantt-track">
        <div className={`gantt-bar ${order.status.replace(/[^a-z]/g, '')}`} style={{ left: `${left}%`, width: `${width}%` }} />
      </div>
    </div>
  );
}
