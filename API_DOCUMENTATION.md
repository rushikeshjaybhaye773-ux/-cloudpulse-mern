# CloudPulse REST API Documentation

Base URL: `http://localhost:5000/api`

All protected endpoints require `Authorization: Bearer <token>`.

## System
- `GET /api/health` — Returns `{ success: true, status: "OK", service: "CloudPulse API", timestamp }`

## Authentication
- `POST /api/auth/register` — Body: `{ name, email, password }` → `201` `{ success, token, user }`
- `POST /api/auth/login` — Body: `{ email, password }` → `200` `{ success, token, user }`
- `GET /api/auth/me` (Protected) — Returns `{ success, user }`

## Services (Protected)
- `GET /api/services?search=&status=&enabled=` — List authenticated user's services
- `POST /api/services` — Body: `{ name, url, description?, checkInterval?, enabled? }` → `201` `{ success, service }`
- `GET /api/services/:id` — Service details, uptime stats, and recent incidents
- `PUT /api/services/:id` — Update service configuration
- `DELETE /api/services/:id` — Delete service, its health checks, and its incidents
- `POST /api/services/:id/check` — Run immediate health check and return updated service & check record
- `GET /api/services/:id/history?limit=50` — Recent `HealthCheck` records

## Incidents (Protected)
- `GET /api/incidents?status=&severity=&serviceId=` — List user's incidents
- `GET /api/incidents/:id` — Single incident details
- `PATCH /api/incidents/:id` — Update `{ status, severity, resolutionNotes }`

## Analytics (Protected)
- `GET /api/dashboard/stats` — Summary counts, average response time, uptime percentage, recent incidents
- `GET /api/analytics/uptime` — Overall and per-service uptime breakdown
- `GET /api/analytics/response-time?limit=40` — Chronological response time series
