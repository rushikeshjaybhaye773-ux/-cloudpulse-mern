# Testing Strategy & Guide

## Backend Automated Tests (Jest + Supertest)

Located in `server/tests/`:

1. **`urlValidator.test.js`**
   - Validates HTTP/HTTPS acceptance and rejection of `ftp://`, `file://`, `javascript:`.
   - Verifies blocking of `localhost`, `127.0.0.1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.169.254`, IPv6 loopback/ULA/link-local, and DNS rebinding to private IPs.
2. **`monitoringAndIncidents.test.js`**
   - Mocks `axios` and `dns` to test `UP` and `DOWN` health check recording, network timeout handling, automatic incident creation on failure, duplicate incident prevention, and automatic incident resolution upon recovery.
3. **`apiRoutes.test.js`**
   - Uses Supertest against the Express `app` (with mocked Mongoose models) to test `/api/health`, `/api/auth/register`, `/api/auth/login`, unauthenticated `401` rejections, SSRF rejection on `POST /api/services`, tenant ownership isolation (`404` for other users' services), and `/api/dashboard/stats`.

## Running Tests & Lint Checks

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
