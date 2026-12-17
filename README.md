# SnipLink — Production-Oriented URL Shortener & Analytics Platform

A full-stack URL shortener built with Node.js, Express 5, MongoDB/Mongoose, and React 19 (Vite + Tailwind CSS + TanStack Router & Query + Redux Toolkit). Engineered with security hardening, custom alias management, link expiration, privacy-conscious click analytics, observability endpoints, Docker Compose orchestration, and GitHub Actions CI/CD.

---
<img width="1917" height="861" alt="image" src="https://github.com/user-attachments/assets/d05fe500-ee8b-4235-9479-00ae2b04a45c" />
<img width="1917" height="853" alt="image" src="https://github.com/user-attachments/assets/99341d6a-08bf-49be-b0bd-d702246e464e" />


## 1. Project Overview & Problem Statement

Long URLs are difficult to share, track, and manage across resumes, campaigns, and documentation. **SnipLink** solves this by providing:

- Collision-resistant short code generation (`nanoid`) with database-level uniqueness and safe retry logic.
- Human-readable custom aliases (e.g., `/portfolio`) with format validation, reserved-path protection, and atomic conflict handling.
- Full link lifecycle management (edit destination, update alias, set expiration timestamps, enable/disable redirects, delete).
- Privacy-conscious click analytics (time-series trends, referrers, device/browser/OS breakdowns) without storing IP addresses or tracking cookies.

---

## 2. Implemented Feature List

### Core URL Shortening
- **Short Code Generation**: 7-character `nanoid` codes with up to 5 collision-retry attempts on MongoDB `11000` duplicate key errors.
- **Redirect Engine**: Fast `.lean()` lookups returning `302` redirects with `Cache-Control: no-store` so expiration and analytics remain accurate.
- **Lifecycle Statuses**: Automatic `410 Gone` responses for expired (`expiresAt`) or owner-disabled (`isActive: false`) links, and `404 Not Found` for nonexistent codes (serving JSON to API clients and a styled HTML page to browser requests).
- **URL Validation & SSRF/XSS Guards**: Rejects non-HTTP(S) schemes (`javascript:`, `data:`, `file:`), embedded credentials, oversized URLs (>2048 chars), self-redirect loops, and local/private IP targets by default.

### Custom Aliases
- **Authenticated Alias Creation**: Prevents anonymous alias squatting; requires a valid session.
- **Validation**: Enforces 3–40 characters, `[a-zA-Z0-9_-]` rules, normalization to lowercase, and a reserved-path blocklist (`api`, `auth`, `dashboard`, `health`, `ready`, `metrics`, etc.).
- **Live Availability Check**: `GET /api/urls/check-alias/:alias` plus MongoDB unique index for concurrency safety.

### User Accounts & Dashboard
- **Authentication**: Registration and login with `bcryptjs` password hashing (cost 10) and `httpOnly` `SameSite=lax` JWT cookies.
- **Link Management**: Create, search, filter (`all`, `active`, `expired`, `disabled`), sort (`newest`, `oldest`, `clicks_desc`, `clicks_asc`), paginate, edit, toggle active state, and delete with ownership checks (`403 Forbidden` for non-owners).

### Analytics
- **Per-URL & Account Overview**: Total links, active links, total clicks, top-performing URLs, daily click trend (7/14/30/90 days), top referrer domains, devices, browsers, and operating systems.
- **Privacy & Accuracy Note**: IP addresses and tracking cookies are **not** stored. Counts reflect aggregate click events (excluding `HEAD` requests) rather than unique visitors.

### Security, Observability & Operations
- **Security Headers & CORS**: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, API `CSP`, `x-powered-by` disabled, and env-configured CORS allowlist.
- **Rate Limiting**: Configurable per-IP fixed-window rate limiters for general API, auth, URL creation, and redirects (`429` + `Retry-After` + `X-RateLimit-*` headers).
- **Observability**: Request correlation IDs (`X-Request-Id`), structured JSON logging, `/health` (liveness), `/ready` (MongoDB ping readiness), `/metrics` (latency, error rate, uptime, domain counters), and graceful `SIGINT`/`SIGTERM` shutdown.

---

## 3. Architecture Diagram

```mermaid
flowchart LR
    Client["Browser / API Client"] -->|HTTP / Cookies| Nginx["Frontend Nginx (:8080)<br/>Static React SPA + Reverse Proxy"]
    Nginx -->|"/, /auth, /dashboard"| SPA["React 19 SPA<br/>(Vite + Tailwind + TanStack + Redux)"]
    Nginx -->|"/api/*, /:code, /health, /ready"| API["Express 5 API (:5000)<br/>Security + Rate Limiter + Observability"]
    API -->|Mongoose Pool| Mongo[("MongoDB 8<br/>users, shorturls, clickevents")]
```

---

## 4. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js 22 (ESM), Express 5, Mongoose 8, MongoDB 8, `jsonwebtoken`, `bcryptjs`, `nanoid`, `cors`, `cookie-parser`, `dotenv` |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, TanStack Router, TanStack Query, Redux Toolkit, Axios |
| **Testing** | Node.js built-in test runner (`node --test`), `esbuild` + `react-dom/server` SSR component tests, ESLint 9 |
| **Containers & CI/CD** | Docker (multi-stage, non-root), Nginx Unprivileged, Docker Compose, GitHub Actions |

---

## 5. Repository Structure

```text
URL_SHORTNER/
├── .github/workflows/
│   ├── ci.yml                  # Backend & frontend tests, lint, build, audit, Docker build check
│   └── cd.yml                  # GHCR image publish & SSH deploy with health check + rollback
├── BACKEND/
│   ├── src/
│   │   ├── config/             # Env config, cookie options, MongoDB connection & readiness
│   │   ├── controller/         # Auth, URL, and user/analytics HTTP controllers
│   │   ├── dao/                # Mongoose queries, pagination, atomic click increments, aggregations
│   │   ├── middleware/         # Auth, security headers, rate limiters, request observability
│   │   ├── models/             # User, shortUrl, and ClickEvent schemas + indexes
│   │   ├── routes/             # Auth, URLs, user, and operational routes
│   │   ├── services/           # Business logic, collision retry, analytics series builder
│   │   ├── utils/              # Validators, JWT/nanoid helpers, logger, metrics, error classes
│   │   └── createApp.js        # Express app factory (testable without side effects)
│   ├── tests/                  # Unit & MongoDB integration tests
│   ├── app.js                  # Server startup & graceful shutdown
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── .env.example
│   └── package.json
├── FRONTEND/
│   ├── src/
│   │   ├── api/                # Axios API modules
│   │   ├── components/         # NavBar, LoginForm, RegisterForm, UrlForm, UserUrl, AnalyticsPanel
│   │   ├── pages/              # HomePage, AuthPage, DashboardPage
│   │   ├── routing/            # TanStack Router route definitions
│   │   ├── store/              # Redux Toolkit auth slice & store
│   │   ├── utils/              # Axios instance, auth guard, URL/alias/clipboard helpers
│   │   └── main.jsx
│   ├── tests/                  # Frontend unit & React component tests
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── .dockerignore
│   ├── .env.example
│   └── package.json
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## 6. Local Setup Instructions

### Prerequisites
- Node.js `>= 22` and npm `>= 10`
- MongoDB `>= 7` running locally (or a MongoDB Atlas URI)

### 1. Configure Environment Variables
```bash
cp BACKEND/.env.example BACKEND/.env
cp FRONTEND/.env.example FRONTEND/.env
```
Update `BACKEND/.env` with your local `MONGO_URI` and a strong `JWT_SECRET` (at least 16–32 characters).

> **Git Hygiene Note**: Never commit `.env` files or `node_modules/`. If an earlier commit tracked them in your local clone, untrack them without deleting local files:
> ```bash
> git rm --cached BACKEND/.env .DS_Store
> git rm --cached -r BACKEND/node_modules
> ```

### 2. Install Dependencies & Start Services
In terminal 1 (Backend):
```bash
cd BACKEND
npm ci
npm run dev
```

In terminal 2 (Frontend):
```bash
cd FRONTEND
npm ci
npm run dev
```

- Frontend UI: `http://localhost:5173`
- Backend API & Short Redirects: `http://localhost:5000`

---

## 7. Environment Variable Reference

| Variable | Component | Default | Description |
| --- | --- | --- | --- |
| `PORT` | Backend | `5000` | HTTP port for the Express server |
| `NODE_ENV` | Backend | `development` | `development`, `test`, or `production` |
| `MONGO_URI` | Backend | — | MongoDB connection string (required) |
| `JWT_SECRET` | Backend | Ephemeral in dev/test | Secret used to sign JWT session cookies (required >=16 chars in production) |
| `JWT_EXPIRES_IN` | Backend | `1h` | JWT expiration duration |
| `APP_URL` | Backend | `http://localhost:5000` | Public base URL for generated short links (no trailing slash) |
| `CORS_ORIGINS` | Backend | `http://localhost:5173` | Comma-separated allowed browser origins |
| `TRUST_PROXY` | Backend | `false` | Set `true` behind Nginx/reverse proxies for accurate `req.ip` rate limiting |
| `COOKIE_SECURE` | Backend | `true` in production | Set `false` only for plain HTTP local Docker testing |
| `ALLOW_PRIVATE_NETWORK_URLS` | Backend | `false` | Allow shortening `localhost`/private IPs (disabled by default for SSRF protection) |
| `RATE_LIMIT_WINDOW_MS` | Backend | `900000` | Rate limit window in ms (15 min) |
| `RATE_LIMIT_GENERAL_MAX` | Backend | `300` | Max `/api/*` requests per IP per window |
| `RATE_LIMIT_CREATE_MAX` | Backend | `60` | Max URL creation / alias checks per IP per window |
| `RATE_LIMIT_AUTH_MAX` | Backend | `20` | Max login/register requests per IP per window |
| `RATE_LIMIT_REDIRECT_WINDOW_MS` | Backend | `60000` | Redirect limiter window in ms (1 min) |
| `RATE_LIMIT_REDIRECT_MAX` | Backend | `600` | Max redirects per IP per minute |
| `VITE_API_URL` | Frontend | `http://localhost:5000` | Backend API base URL (`""` for Nginx same-origin proxy) |

---

## 8. Database Setup & Indexes

Mongoose manages schemas and automatically builds indexes on startup:
- `users`: unique index on `email`.
- `shorturls`: unique index on `short_url`, index on `expiresAt`, index on `user`, compound indexes `{ user: 1, createdAt: -1 }` and `{ user: 1, clicks: -1 }`.
- `clickevents`: compound indexes `{ shortUrlId: 1, clickedAt: -1 }` and `{ userId: 1, clickedAt: -1 }`.

No separate SQL migration runner is required; indexes are created automatically when connecting to MongoDB.

---

## 9. Docker Compose Instructions

The root `docker-compose.yml` runs three services: `mongodb` (`mongo:8.0` with persistent `mongo_data` volume), `backend` (non-root Node 22 Alpine), and `frontend` (non-root Nginx Unprivileged serving the built SPA on port `8080` and proxying `/api/*` and `/:code` to `backend:5000`).

### Start the Full Stack
```bash
docker compose up --build
```
Access the application at `http://localhost:8080`.

### Inspect Logs & Stop Services
```bash
docker compose logs -f backend frontend
docker compose down        # Stop containers (preserves database volume)
docker compose down -v     # Stop containers and remove database volume
```

> Note: Set `JWT_SECRET` in a root `.env` file before running `docker compose up` outside local testing. Compose automatically routes to `mongodb://mongodb:27017/url_shortener` and `http://localhost:8080` unless overridden with `DOCKER_MONGO_URI`, `DOCKER_APP_URL`, or `DOCKER_CORS_ORIGINS`.

---

## 10. API Endpoint Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Create user account, set `accessToken` cookie (`201 Created`).
  ```json
  // Request
  { "name": "Jane Doe", "email": "jane@example.com", "password": "password123" }
  // Response (201)
  { "user": { "_id": "...", "name": "Jane Doe", "email": "jane@example.com" }, "message": "Registration successful" }
  ```
- `POST /api/auth/login` — Authenticate and set cookie (`200 OK` / `401 Unauthorized`).
- `POST /api/auth/logout` — Clear session cookie (`200 OK`).
- `GET /api/auth/me` — Return authenticated user (`200 OK` / `401 Unauthorized`).

### Short URLs (`/api/urls` & legacy `POST /api/create`)
- `POST /api/urls` — Shorten a URL (anonymous or authenticated). Custom aliases require authentication.
  ```json
  // Request
  { "url": "https://example.com/docs", "customAlias": "my-docs", "title": "Docs", "expiresAt": "2027-01-01T00:00:00.000Z" }
  // Response (201)
  {
    "shortUrl": "http://localhost:5000/my-docs",
    "data": { "_id": "...", "full_url": "https://example.com/docs", "short_url": "my-docs", "clicks": 0, "isActive": true }
  }
  ```
- `GET /api/urls/check-alias/:alias` — Check format, reserved words, and DB availability (`200 OK`).
- `GET /api/urls?search=&status=all&sort=newest&page=1&limit=10` — Paginated list of user's URLs + summary (`200 OK`, auth required).
- `PATCH /api/urls/:id` — Update destination, alias, title, expiration, or `isActive` (`200 OK`, owner only).
- `DELETE /api/urls/:id` — Delete URL and its click events (`200 OK`, owner only).

### Analytics & Redirects
- `GET /api/urls/:id/analytics?days=30` — Per-URL daily series, referrers, devices, browsers, OS (`200 OK`, owner only).
- `GET /api/analytics/overview?days=14` — Account-wide summary, top URLs, and breakdowns (`200 OK`, auth required).
- `GET /:id` — Redirects (`302 Found`) if active and unexpired; `404` if missing; `410 Gone` if expired or disabled.

### Operations
- `GET /health` — Process liveness (`200 OK`).
- `GET /ready` — MongoDB readiness ping (`200 OK` or `503 Service Unavailable`).
- `GET /metrics` — JSON uptime, request totals, error rate, average/max latency, memory usage.

---

## 11. Authentication & Security Notes

- Passwords are never stored or returned in plaintext (`select: false` + `toJSON` transform + `bcryptjs` hashing).
- Auth tokens are delivered in `httpOnly` cookies (`SameSite=lax`, `Secure` in production) instead of `localStorage`.
- Redirect destinations are strictly limited to `http:` / `https:` with private-network/SSRF and self-redirect checks.
- All user-owned CRUD/analytics routes verify ownership (`urlDoc.user === req.user._id`).

---

## 12. Testing Commands

### Backend Tests (Unit + MongoDB Integration)
```bash
cd BACKEND
npm test
```
Uses `TEST_MONGO_URI` when provided (e.g., CI MongoDB service container) or spawns an isolated temporary local `mongod` instance automatically.

### Frontend Lint, Tests & Production Build
```bash
cd FRONTEND
npm run lint
npm test
npm run build
```

---

## 13. GitHub Actions CI/CD

- **CI (`.github/workflows/ci.yml`)**: Runs on pushes and PRs to `main`/`master`. Starts a `mongo:8.0` service container, runs backend tests (`14` unit + integration tests), runs frontend ESLint, frontend tests (`8` tests), Vite build, `npm audit --omit=dev --audit-level=high`, `docker compose config --quiet`, and `docker compose build`.
- **CD (`.github/workflows/cd.yml`)**: Triggered after CI succeeds on `main` (or manual dispatch) with `production` environment protection. Safely skips remote deployment if `DEPLOY_HOST`, `DEPLOY_USER`, or `DEPLOY_SSH_KEY` secrets are not yet configured; when configured, pushes tagged images to GHCR, deploys via `docker compose`, polls `/ready`, and rolls back automatically on health-check failure.

---

## 14. Deployment Instructions

1. Provision a Linux host with Docker Engine & Docker Compose v2 and a managed MongoDB database (or use the Compose MongoDB service with persistent volumes).
2. Configure HTTPS termination (Caddy, Nginx + Certbot, or cloud load balancer) in front of port `8080` and set `COOKIE_SECURE=true`, `APP_URL=https://your-domain.com`, and `CORS_ORIGINS=https://your-domain.com`.
3. Configure GitHub Repository Secrets (`DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, optional `DEPLOY_PATH`) and `production` environment reviewers if enabling CD.

---

## 15. Troubleshooting Guide

- **`/ready` returns `503`**: Verify `MONGO_URI` and confirm MongoDB is reachable.
- **Auth cookies not persisting in browser**: Ensure `CORS_ORIGINS` matches the exact frontend origin (scheme + host + port) and `COOKIE_SECURE=false` when testing locally over `http://`.
- **Custom alias rejected**: Aliases must be 3–40 alphanumeric/hyphen/underscore characters and cannot match reserved system routes (`api`, `auth`, `dashboard`, `health`, `ready`, `metrics`).

---

## 16. Known Limitations & Planned Improvements

### Current Limitations
- Rate limiting uses in-memory per-process buckets; multi-instance horizontal scaling would require a shared store (e.g., Redis) for global rate-limit counters.
- Click analytics writes synchronously to MongoDB on redirect; at high traffic (>1,000 req/s), buffering click events or offloading writes would reduce redirect tail latency.
- Country-level geo-analytics is intentionally omitted until a privacy-safe local GeoIP database (e.g., MaxMind GeoLite2) is added without sending user IPs to third-party APIs.

### Future Improvements
- Refresh-token rotation and email verification / password reset flows.
- Redis caching layer for hot short-code lookups and distributed rate limiting.
- QR code export for shortened URLs and bulk CSV link export.
