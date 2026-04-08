# Manufacturing ERP Simulator

SyteLine-style manufacturing ERP demo built with **React**, **Node.js/Express**, and **PostgreSQL-only** persistence.

## Included capabilities

- Production order dashboard with status flow: `planned → in-progress → completed`
- Inventory control with automated reorder point alerts
- Bill of Materials (BOM) viewer with cost rollups
- Shop floor control with work centers and labor tracking
- MRP shortage and expedite recommendations
- Real-time capacity planning stream
- Drag-and-drop production scheduling and Gantt view
- Risk register and stakeholder PDF export
- Workshop-style training panel for planners, supervisors, and leadership
- **Role-based authentication, self-service registration, and an admin RBAC console**
- **Polished KPI and performance charts** for executive review
- **Realistic CRUD flows** for work orders, inventory adjustments, and risks
- **Audit history screen** for login, registration, scheduling, inventory, risk, and user-access changes
- Seeded demo data with **1,200 realistic SKUs**, **72 work orders**, inventory movements, and audit history

## Quick start

### 1) Start PostgreSQL
```bash
docker compose up -d
```

Then ensure `backend/.env` exists with the configured `DATABASE_URL` (default Docker port `15432`).

### 2) Install and run
```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000/api/health`

> The app now runs in **PostgreSQL-only mode**. It will not start without a working database connection.

## Demo authentication

Use these demo accounts in the UI:

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Admin123!` |
| Planner | `planner` | `Planner123!` |
| Supervisor | `supervisor` | `Supervisor123!` |
| Executive | `executive` | `Executive123!` |

- `admin`: RBAC console plus full ERP access
- `planner`: full manufacturing CRUD including delete
- `supervisor`: create/update/adjust without delete
- `executive`: read-only dashboards

## Build verification
```bash
npm run build
```

## Deploy to Render
This repo now includes a root `render.yaml` for a **single-service Render deployment**:

- the **Express backend** runs as the web service
- the **React frontend** is built during deploy and served from the same app
- Render provisions a managed Postgres database and injects `DATABASE_URL`

### One-click deploy
Open:

```text
https://render.com/deploy?repo=https://github.com/jems0906/Manufacturing-ERP-Simulator
```

### Render settings used
- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Health check:** `/api/health`

## Project structure

```text
backend/   Express API, seeded ERP logic, auth, PostgreSQL schema
frontend/  React dashboard with charts, login, drag/drop scheduling, PDF export
```

## Main API routes

### Read routes
- `GET /api/dashboard`
- `GET /api/orders`
- `GET /api/inventory`
- `GET /api/boms/:sku`
- `GET /api/shop-floor`
- `GET /api/mrp`
- `GET /api/risks`
- `GET /api/training`
- `GET /api/capacity/stream`

### Auth + CRUD routes
- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/auth/me`
- `GET /api/audit`
- `GET /api/admin/rbac`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:userId`
- `POST /api/orders`
- `PUT /api/orders/:orderNo`
- `PATCH /api/orders/:orderNo`
- `DELETE /api/orders/:orderNo`
- `POST /api/schedule/resequence`
- `POST /api/inventory/:sku/adjust`
- `POST /api/risks`
- `PATCH /api/risks/:riskId`
- `DELETE /api/risks/:riskId`
