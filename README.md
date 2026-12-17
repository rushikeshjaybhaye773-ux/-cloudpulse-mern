# CloudPulse – Service Monitoring & Incident Management Platform

CloudPulse is a full-stack MERN cloud service monitoring platform that enables developers and engineering teams to monitor websites and HTTP APIs, measure response times, automatically detect outages, and manage incident lifecycles from detection through recovery.

**Author:** Rushikesh Nandu Jaybhaye

## Live Demo

- **Live Application (Frontend – Vercel):** https://cloudpulse-mern-neon.vercel.app
- **Backend API Health Endpoint (Render):** https://cloudpulse-api-mou7.onrender.com/api/health

> **Note:** The backend is hosted on Render's free tier, so the initial request after a period of inactivity may take 30–50 seconds while the service wakes up.

---

## Problem Statement

Engineering teams need immediate visibility when external APIs, web applications, or microservices degrade or go offline. Manual checks do not scale, and uncoordinated outage tracking leads to duplicate alerts and slow resolution. CloudPulse automates scheduled health checks, isolates multi-tenant user data, prevents SSRF abuse, and links service failures directly to an incident lifecycle.

---

## Features

- **JWT Authentication & Tenant Isolation**: Secure registration/login with `bcryptjs` password hashing and per-user data isolation across all endpoints.
- **Service Management**: Add, edit, delete, search, filter, pause/resume, and trigger on-demand health checks for HTTP/HTTPS endpoints.
- **Automated Monitoring Engine**: `node-cron` scheduler with batch and per-service overlap coalescing, configurable intervals/timeouts, `UP` / `DEGRADED` / `DOWN` / `UNKNOWN` status tracking, and historical check storage.
- **Automated Incident Management**: Opens incidents on service failure, prevents duplicate incidents during repeated failures, tracks `Open` / `Investigating` / `Resolved` states and `Low` / `Medium` / `High` / `Critical` severities, and auto-resolves monitoring incidents on recovery.
- **Analytics & Dashboard**: Real MongoDB aggregations for uptime percentage, average latency, operational/degraded/unavailable/unknown service counts, response time history charts, service availability breakdown, and recent incidents.
- **SSRF-Hardened URL Validation**: Blocks `localhost`, loopback, private networks, link-local/cloud metadata endpoints (`169.254.169.254`), non-HTTP(S) schemes, IPv4-mapped IPv6 addresses, DNS rebinding via pinned per-request HTTP(S) agents, and unsafe redirects.
- **Modern UI**: Route-level lazy loading (`React.lazy` + `Suspense`), responsive sidebar navigation, Dark/Light theme toggle, loading skeletons, empty states, toast notifications, and confirmation dialogs.

---

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React, React Context API
- **Backend**: Node.js, Express.js, MongoDB Atlas / Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `node-cron`, Axios, Helmet, `express-rate-limit`
- **Testing & DevOps**: Jest, Supertest, ESLint, GitHub Actions CI, Docker & Docker Compose

---

## System Architecture & Project Structure

```
+-------------------+        HTTPS / REST        +-------------------------+
|   React + Vite    |  <---------------------->  |   Express.js REST API   |
|  Tailwind + UI    |       JWT Bearer Auth      |  Helmet + Rate Limiter  |
+-------------------+                            +------------+------------+
                                                              |
                 +--------------------------------------------+--------------------------------------------+
                 |                                            |                                            |
                 v                                            v                                            v
+----------------+----------------+          +----------------+----------------+          +----------------+----------------+
|    MongoDB Atlas / Mongoose     |          |   Monitoring Engine (cron)      |          |   Incident Automation Service   |
| Users, Services, Checks, Incid. |          | SSRF Guard + Pinned DNS Agent   |          | Deduplicate & Auto-Resolve      |
+---------------------------------+          +---------------------------------+          +---------------------------------+
```

```
cloudpulse-mern/
├── .github/workflows/ci.yml   # GitHub Actions CI (server lint/test + client lint/build)
├── client/                    # React + Vite + Tailwind CSS frontend
│   ├── Dockerfile
│   └── src/
│       ├── api/               # Axios client & auth/401 interceptors
│       ├── components/        # Layout, ProtectedRoute, StatusBadge, ConfirmDialog, Skeleton
│       ├── context/           # AuthContext, ThemeContext, ToastContext
│       └── pages/             # 12 lazy-loaded application pages
├── docs/
│   └── screenshots/           # Actual application and activity screenshots
├── server/                    # Node.js + Express REST API
│   ├── Dockerfile
│   ├── src/
│   │   ├── config/            # env validation & MongoDB connection
│   │   ├── controllers/       # auth, service, incident, analytics controllers
│   │   ├── jobs/              # node-cron monitoring job
│   │   ├── middleware/        # JWT protect & centralized error handler
│   │   ├── models/            # User, Service, HealthCheck, Incident schemas
│   │   ├── routes/            # Express routers
│   │   ├── services/          # monitoringService & incidentService
│   │   └── utils/             # AppError & SSRF-hardened urlValidator
│   └── tests/                 # Jest + Supertest suites (40 tests)
├── API_DOCUMENTATION.md
├── ARCHITECTURE.md
├── CODE0_USAGE.md
├── TESTING.md
├── docker-compose.yml
└── .env.example
```

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for detailed component and schema documentation.

---

## Installation & Setup

### Prerequisites
- Node.js 22 (used by the Dockerfiles and GitHub Actions workflow)
- MongoDB Atlas URI, local MongoDB instance, or Docker Compose MongoDB service
- Docker & Docker Compose (optional, for containerized execution)

### 1. Configure Environment
From the repository root, copy `.env.example` to `server/.env` and replace the placeholders with your own local configuration. PowerShell:

```powershell
Copy-Item .env.example server/.env
```

For the frontend, create `client/.env` and set `VITE_API_URL` if the API is not at its local default. `.env.example` lists the server and client variables; it contains placeholders, not usable credentials. Keep `.env` files out of version control.

### 2. Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
```

### 3. Start Backend & Frontend
Terminal 1 (Backend):
```bash
cd server
npm run dev
```

Terminal 2 (Frontend):
```bash
cd client
npm run dev
```

Frontend runs at `http://localhost:5173` (or the next available Vite port) and the Vite development server proxies `/api` to `http://localhost:5000`.

---

## Environment Variables

Configure `server/.env` using [`.env.example`](./.env.example) as reference (never commit `.env` or real secrets):

| Variable | Used by | Description | Example value |
| --- | --- | --- | --- |
| `PORT` | Server | Backend API port | `5000` |
| `NODE_ENV` | Server | Runtime environment | `development` |
| `MONGODB_URI` | Server | MongoDB connection string | `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<database>` |
| `JWT_SECRET` | Server | Secret used to sign tokens; configure a strong random value in production | `<replace_with_a_long_random_secret>` |
| `JWT_EXPIRES_IN` | Server | JWT expiration duration | `7d` |
| `CLIENT_URL` | Server | Allowed frontend CORS origin | `http://localhost:5173` |
| `MONITOR_CRON_SCHEDULE` | Server | `node-cron` schedule expression | `* * * * *` |
| `MONITOR_REQUEST_TIMEOUT_MS` | Server | Outbound health-check timeout in milliseconds | `5000` |
| `MONITOR_MAX_RESPONSE_BYTES` | Server | Maximum outbound response size in bytes | `1048576` |
| `MONITOR_DEGRADED_THRESHOLD_MS` | Server | Latency threshold for `DEGRADED` status in milliseconds | `1500` |
| `RATE_LIMIT_WINDOW_MS` | Server | API rate-limit window in milliseconds | `900000` |
| `RATE_LIMIT_MAX` | Server | Maximum API requests per rate-limit window | `200` |
| `VITE_API_URL` | Client | API base URL used by the frontend | `http://localhost:5000/api` |

All values above are configuration examples; angle-bracketed parts are placeholders. Do not put real credentials in this README or commit local environment files.

---

## API Documentation

Full endpoint specifications are documented in [`API_DOCUMENTATION.md`](./API_DOCUMENTATION.md), covering:
- **System**: `GET /api/health`
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Services**: `GET/POST /api/services`, `GET/PUT/DELETE /api/services/:id`, `POST /api/services/:id/check`, `GET /api/services/:id/history`
- **Incidents**: `GET /api/incidents`, `GET/PATCH /api/incidents/:id`
- **Analytics**: `GET /api/dashboard/stats`, `GET /api/analytics/uptime`, `GET /api/analytics/response-time`

---

## Testing & Verification Results

### Automated Backend Tests & Lint
```bash
cd server
npm test
npm run lint
```
- **Observed Result**: **4 passed, 4 total** test suites (`apiRoutes.test.js`, `monitoringAndIncidents.test.js`, `urlValidator.test.js`, `envConfig.test.js`); **40 passed, 40 total** tests (using mocked Mongoose models, `axios`, and `dns`).
- **Server ESLint**: Passed with **0 errors**.

### Frontend Lint & Production Bundle Optimization
```bash
cd client
npm run lint
npm run build
```
- **Client ESLint**: Passed with **0 errors** (3 `react-refresh/only-export-components` warnings in Context files).
- **Bundle Optimization**: Route-level lazy loading (`React.lazy` + `Suspense`) in `client/src/App.jsx` reduced the initial JavaScript entry bundle from **764.28 kB** (`216.40 kB` gzip) to **260.20 kB** (`87.84 kB` gzip). The latest verified build also emits a separate Recharts chunk of **398.13 kB** (`109.27 kB` gzip) and no chunk above Vite's `500 kB` warning threshold. This measures the initial entry, not total JavaScript: route chunks are emitted separately and chart routes load Recharts.

See [`TESTING.md`](./TESTING.md) for detailed test coverage.

---

## Docker & CI/CD Configuration

- **Docker Compose**: [`docker-compose.yml`](./docker-compose.yml) defines `mongo` (`mongo:7`), `server` ([`server/Dockerfile`](./server/Dockerfile)), and `client` ([`client/Dockerfile`](./client/Dockerfile), served via `nginx:alpine`). Run the local Compose stack with:
  ```bash
  docker compose up --build
  ```
  The frontend is exposed on port `3000`, the API on `5000`, and MongoDB on `27017`. The Compose file contains a sample JWT setting for local use; replace it with a strong secret and review the deployment configuration before using this setup in production.
- **GitHub Actions CI**: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs `npm ci`, `npm run lint`, and `npm test` for `server/`, plus `npm ci`, `npm run lint`, and `npm run build` for `client/` on every push and pull request to `main`/`master`.

---

## AI-Assisted Development Experience (Code0)

Five development activities were completed using the **Code0** VS Code extension and documented with prompts, modified files, and independent verification in [`CODE0_USAGE.md`](./CODE0_USAGE.md):

1. **Activity 1 – Dashboard Statistics Review & Fix**: Added the `Degraded Services` summary card and updated the empty-incidents message to accurately reflect service health.
2. **Activity 2 – Monitoring & Incident Reliability**: Coalesced concurrent same-service checks, prevented database/persistence errors from recording false `DOWN` outages, and logged scheduled check rejections.
3. **Activity 3 – Security Review & Hardening**: Added pinned-IP HTTP(S) agents to prevent DNS rebinding, hex IPv4-mapped IPv6 blocking, strict production `JWT_SECRET` enforcement, and production 500 error redaction.
4. **Activity 4 – Backend Regression Coverage**: Added 12 regression tests covering service update/delete ownership, validation errors, empty dashboard stats, uptime/latency math, intervals, and incident updates (bringing total to 40 passing tests).
5. **Activity 5 – Frontend Bundle Optimization & Route Splitting**: Converted all 12 route pages to `React.lazy` + `Suspense`, reducing the initial JS entry from `764.28 kB` to `260.20 kB`.

---

## Known Limitations

- In-memory overlap coalescing in `monitoringService.js` protects a single Node.js process; horizontal multi-instance scaling would require a distributed lock (e.g., Redis).
- Backend automated tests use mocked Mongoose models, `axios`, and `dns` rather than a live MongoDB instance or live external targets.
- Alert notifications are currently surfaced in-app; email or Slack webhook notifications are not yet implemented.
- Three `react-refresh/only-export-components` ESLint warnings remain in `client/src/context/` where provider components and hooks share a file.

---

## Screenshots

Actual application captures are stored in [`docs/screenshots/`](./docs/screenshots/). The dashboard screenshot below is a local application capture; screenshots are not fabricated.

### Operations Dashboard
![CloudPulse Operations Dashboard](./docs/screenshots/dashboard.jpg)

Additional actual captures in the folder include [services](./docs/screenshots/services.jpg), [incidents](./docs/screenshots/incidents.jpg), [analytics](./docs/screenshots/analytics.jpg), [light theme settings](./docs/screenshots/settings-light.jpg), and [dark theme settings](./docs/screenshots/settings-dark.jpg). Code0 activity evidence screenshots are also available there.

### Code0-Assisted Pull Requests (GitHub) & CodeZero Tasks
![CodeZero Completed Tasks in VS Code](./docs/screenshots/code0-completed-tasks.jpg)
![PR 1 - Dashboard Statistics Consistency](./docs/screenshots/pr-1-dashboard-stats.jpg)
![PR 2 - Monitoring Reliability & Incident Lifecycle](./docs/screenshots/pr-2-monitoring-reliability.jpg)
![PR 3 - Security Hardening](./docs/screenshots/pr-3-security-hardening.jpg)
![PR 4 - Backend Regression Testing](./docs/screenshots/pr-4-backend-testing.jpg)
![PR 5 - Frontend Bundle Optimization](./docs/screenshots/pr-5-frontend-optimization.jpg)
