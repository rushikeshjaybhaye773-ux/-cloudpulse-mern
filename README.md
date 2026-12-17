# CloudPulse – Service Monitoring & Incident Management Platform

CloudPulse is a full-stack MERN cloud service monitoring platform that enables developers and engineering teams to monitor websites and HTTP APIs, measure response times, automatically detect outages, and manage incident lifecycles from detection through recovery.

**Author:** Rushikesh Jaybhaye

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
│       ├── api/               # Axios client & JWT/401 interceptors
│       ├── components/        # Layout, ProtectedRoute, StatusBadge, ConfirmDialog, Skeleton
│       ├── context/           # AuthContext, ThemeContext, ToastContext
│       └── pages/             # 12 lazy-loaded application pages
├── docs/
│   └── screenshots/           # Application & verification screenshots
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
- Node.js 20+ (verified on Node v22)
- MongoDB Atlas URI or local MongoDB instance
- Docker & Docker Compose (optional, for containerized execution)

### 1. Clone & Configure Environment
Copy `.env.example` to `server/.env` and replace placeholder values with your own configuration:

```bash
cp .env.example server/.env
```

### 2. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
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

Frontend runs at `http://localhost:5173` (or next available Vite port) and proxies `/api` to `http://localhost:5000`.

---

## Environment Variables

Configure `server/.env` using [`.env.example`](./.env.example) as reference (never commit `.env` or real secrets):

| Variable | Description | Example Placeholder |
| --- | --- | --- |
| `PORT` | Backend API port | `5000` |
| `NODE_ENV` | Runtime environment (`development` / `production`) | `development` |
| `MONGODB_URI` | MongoDB Atlas or local connection string | `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/cloudpulse?retryWrites=true&w=majority` |
| `JWT_SECRET` | Secret key for signing JWTs (required in production) | `<long_random_secret_at_least_32_chars>` |
| `JWT_EXPIRES_IN` | JWT expiration duration | `7d` |
| `CLIENT_URL` | Allowed CORS origin for frontend | `http://localhost:5173` |
| `MONITOR_CRON_SCHEDULE` | `node-cron` schedule expression | `* * * * *` |
| `MONITOR_REQUEST_TIMEOUT_MS` | Outbound HTTP check timeout (ms) | `5000` |
| `MONITOR_MAX_RESPONSE_BYTES` | Maximum outbound response size (bytes) | `1048576` |
| `MONITOR_DEGRADED_THRESHOLD_MS` | Latency threshold for `DEGRADED` status (ms) | `1500` |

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
- **Bundle Optimization**: Route-level lazy loading (`React.lazy` + `Suspense`) in `client/src/App.jsx` reduced the initial JavaScript entry bundle from **764.28 kB** (`216.40 kB` gzip) to **260.20 kB** (`87.84 kB` gzip), splitting Recharts into a separate **398.13 kB** (`109.27 kB` gzip) chunk and eliminating Vite's `> 500 kB` chunk warning.

See [`TESTING.md`](./TESTING.md) for detailed test coverage.

---

## Docker & CI/CD Configuration

- **Docker Compose**: [`docker-compose.yml`](./docker-compose.yml) defines `mongo` (`mongo:7`), `server` ([`server/Dockerfile`](./server/Dockerfile)), and `client` ([`client/Dockerfile`](./client/Dockerfile) served via `nginx:alpine`). Run locally with:
  ```bash
  docker compose up --build
  ```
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

### Operations Dashboard & Recent Incidents
![Operations Dashboard](./docs/screenshots/dashboard.jpg)
![Dashboard Recent Incidents](./docs/screenshots/dashboard-incidents.jpg)

### Services Management & Add Service (Dark Mode)
![Monitored Services](./docs/screenshots/services.jpg)
![Add New Service - Dark Mode](./docs/screenshots/add-service-dark.jpg)

### Incident Management & Analytics
![Incidents Management](./docs/screenshots/incidents.jpg)
![Analytics](./docs/screenshots/analytics.jpg)

### Settings (Light & Dark Themes)
![Settings Light Mode](./docs/screenshots/settings-light.jpg)
![Settings Dark Mode](./docs/screenshots/settings-dark.jpg)

### Code0-Assisted Pull Requests (GitHub)
![PR 1 - Dashboard Statistics Consistency](./docs/screenshots/pr-1-dashboard-stats.jpg)
![PR 2 - Monitoring Reliability & Incident Lifecycle](./docs/screenshots/pr-2-monitoring-reliability.jpg)
![PR 3 - Security Hardening](./docs/screenshots/pr-3-security-hardening.jpg)
![PR 4 - Backend Regression Testing](./docs/screenshots/pr-4-backend-testing.jpg)
![PR 5 - Frontend Bundle Optimization](./docs/screenshots/pr-5-frontend-optimization.jpg)
