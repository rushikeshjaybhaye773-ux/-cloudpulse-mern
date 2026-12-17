# CloudPulse – Service Monitoring & Incident Management Platform

CloudPulse is a full-stack MERN cloud service monitoring platform that enables developers and engineering teams to monitor websites and HTTP APIs, measure response times, automatically detect outages, and manage incident lifecycles from detection through recovery.

## Problem Statement

Engineering teams need immediate visibility when external APIs, web applications, or microservices degrade or go offline. Manual checks do not scale, and uncoordinated outage tracking leads to duplicate alerts and slow resolution. CloudPulse automates scheduled health checks, isolates multi-tenant user data, prevents SSRF abuse, and links service failures directly to an incident lifecycle.

## Features

- **JWT Authentication & Tenant Isolation**: Secure registration/login with `bcryptjs` password hashing and per-user data isolation across all endpoints.
- **Service Management**: Add, edit, delete, search, filter, pause/resume, and trigger on-demand health checks for HTTP/HTTPS endpoints.
- **Automated Monitoring Engine**: `node-cron` scheduler with overlap prevention, configurable intervals/timeouts, `UP` / `DEGRADED` / `DOWN` / `UNKNOWN` status tracking, and historical check storage.
- **Automated Incident Management**: Opens incidents on service failure, prevents duplicate incidents during repeated failures, tracks `Open` / `Investigating` / `Resolved` states and `Low` / `Medium` / `High` / `Critical` severities, and auto-resolves monitoring incidents on recovery.
- **Analytics & Dashboard**: Real MongoDB aggregations for uptime percentage, average latency, response time history charts, service availability breakdown, and recent incidents.
- **SSRF-Hardened URL Validation**: Blocks `localhost`, loopback, private networks, link-local/cloud metadata endpoints (`169.254.169.254`), non-HTTP(S) schemes, DNS rebinding to private IPs, and unsafe redirects.
- **Modern UI**: Responsive sidebar navigation, Dark/Light theme toggle, loading skeletons, empty states, toast notifications, and confirmation dialogs.

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React, React Context API
- **Backend**: Node.js, Express.js, MongoDB Atlas / Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `node-cron`, Axios, Helmet, `express-rate-limit`
- **Testing & DevOps**: Jest, Supertest, ESLint, GitHub Actions CI, Docker & Docker Compose

## Architecture Diagram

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
| Users, Services, Checks, Incid. |          | SSRF Guard + Axios + Timeouts   |          | Deduplicate & Auto-Resolve      |
+---------------------------------+          +---------------------------------+          +---------------------------------+
```

## Installation & Setup

### Prerequisites
- Node.js 20+ (tested on Node v22)
- MongoDB Atlas URI or local MongoDB instance

### 1. Clone & Configure Environment
Copy `.env.example` to `server/.env` and update your values:

```bash
cp .env.example server/.env
```

### 2. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 3. Run Backend & Frontend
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

Frontend runs at `http://localhost:5173` and proxies `/api` to `http://localhost:5000`.

## Environment Variables

See [`.env.example`](./.env.example) for all variables (`PORT`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `MONITOR_CRON_SCHEDULE`, `MONITOR_REQUEST_TIMEOUT_MS`, `MONITOR_MAX_RESPONSE_BYTES`, `MONITOR_DEGRADED_THRESHOLD_MS`).

## Testing Instructions

```bash
cd server
npm test
npm run lint
```

```bash
cd client
npm run lint
npm run build
```

## Screenshots

_Add screenshots of Dashboard, Services, Service Details, Incidents, and Dark/Light themes here after running locally._

## Known Limitations

- In-memory overlap lock (`isRunning`) in `monitoringService.js` protects a single Node.js instance; multi-instance horizontal scaling would require a distributed lock (e.g., Redis).
- Alert notifications are currently surfaced in-app; email/Slack webhooks can be added as a future extension.

## Deployment Instructions

- **Docker Compose**: Run `docker compose up --build` from the project root after setting production secrets in `docker-compose.yml` or environment variables.
- **Cloud Hosting**: Deploy `client/` to Vercel/Netlify (set `VITE_API_URL` to your API URL) and `server/` to Render/Railway/Fly.io with MongoDB Atlas.

## AI-Assisted Development Experience

See [`CODE0_USAGE.md`](./CODE0_USAGE.md) for documented Code0 VS Code extension sessions, prompts, independent verification, and outcomes.
