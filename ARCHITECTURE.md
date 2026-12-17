# CloudPulse Architecture

## Overview

CloudPulse follows a layered MERN architecture separating HTTP routing, request/response handling, domain services, scheduled jobs, and Mongoose persistence.

## Directory Structure

```
cloudpulse-mern/
├── .github/workflows/ci.yml   # GitHub Actions CI pipeline
├── client/                    # React + Vite + Tailwind CSS frontend
│   └── src/
│       ├── api/               # Axios client & auth/401 interceptors
│       ├── components/        # Layout, ProtectedRoute, StatusBadge, ConfirmDialog, Skeleton
│       ├── context/           # AuthContext, ThemeContext, ToastContext
│       └── pages/             # 12 application pages
├── server/                    # Node.js + Express REST API
│   ├── src/
│   │   ├── config/            # env loader & MongoDB connection
│   │   ├── controllers/       # auth, service, incident, analytics controllers
│   │   ├── jobs/              # node-cron monitoring job
│   │   ├── middleware/        # JWT protect & centralized error handler
│   │   ├── models/            # User, Service, HealthCheck, Incident schemas
│   │   ├── routes/            # Express routers
│   │   ├── services/          # monitoringService & incidentService
│   │   └── utils/             # AppError & SSRF-hardened urlValidator
│   └── tests/                 # Jest + Supertest test suites
├── docker-compose.yml
└── .env.example
```

## Data Models

- **User**: `name`, `email` (unique), `passwordHash` (`select: false`), `createdAt`.
- **Service**: `userId` (indexed), `name`, `url`, `description`, `status` (`UP|DOWN|DEGRADED|UNKNOWN`), `checkInterval`, `enabled`, `lastCheckedAt`, `lastResponseTime`, `createdAt`, `updatedAt`.
- **HealthCheck**: `serviceId` (indexed), `status`, `statusCode`, `responseTime`, `errorMessage`, `checkedAt`.
- **Incident**: `userId`, `serviceId`, `title`, `description`, `severity` (`Low|Medium|High|Critical`), `status` (`Open|Investigating|Resolved`), `startedAt`, `resolvedAt`, `resolutionNotes`, `source` (`monitoring|manual`).

## Security Controls

1. **Authentication & Authorization**: JWT Bearer tokens verified by `protect` middleware; every service and incident query filters by `req.user._id`.
2. **SSRF Prevention**: `urlValidator.js` enforces `http:`/`https:`, blocks credentials in URLs, blocks `localhost` and `.local`/`.internal` hostnames, blocks private/loopback/link-local/metadata IPv4 & IPv6 ranges, performs DNS lookup validation before every outbound request, and validates redirect hops manually (`maxRedirects: 0`).
3. **HTTP Hardening**: `helmet()`, strict CORS origin, `express-rate-limit` on `/api`, `100kb` JSON body limit, and `1MB` outbound response limit (`MONITOR_MAX_RESPONSE_BYTES`).
