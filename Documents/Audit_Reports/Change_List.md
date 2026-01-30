# Change List

> **Note:** This is an audit report. No code changes were made. Git status remains clean.

---

## Files To Be Modified

| File | Change Type | Risk | Priority |
|------|-------------|------|----------|
| `api/db/mssql_client.mjs` | Config fix | Med | P0 |
| `api/auth_middleware.mjs` | Config fix | Med | P0 |
| `api/auth_routes.mjs` | Security fix + Config | Med | P0 |
| `api/phase2b_routes.mjs` | Bug fix (typos) | Low | P0 |
| `api/sql_dataset_routes.mjs` | Security refactor | Med | P1 |
| `api/folder_routes.mjs` | Security refactor | Med | P1 |
| `api/index.js` | Config fix (CORS) + Rate limit | Med | P1 |
| `studio/package.json` | Dependency update | Low | P0 |
| `studio/src/context/AuthContext.jsx` | Config fix | Low | P1 |
| `api/setup_admin.mjs` | Remove hardcoded pwd | Low | P2 |
| `api/scripts/reset_password.mjs` | Remove hardcoded pwd | Low | P2 |
| `docker-compose.yml` | Use env vars for creds | Low | P2 |

---

## Detailed Change Descriptions

### api/db/mssql_client.mjs
- **Current:** Fallback credentials `SA` / `sql@2019`
- **Change:** Remove fallbacks, require env vars, fail fast
- **Acceptance:** Server crashes if `DB_USER`/`DB_PASSWORD` not set

### api/auth_middleware.mjs
- **Current:** Fallback JWT secret `nexus-secret-key-change-in-production`
- **Change:** Remove fallback, require `JWT_SECRET` env var
- **Acceptance:** Server crashes if `JWT_SECRET` not set

### api/auth_routes.mjs
- **Current:** `/api/auth/register` has no auth check
- **Change:** Add `verifyToken`, `requireRole(['Admin'])` middleware
- **Acceptance:** Non-admin users cannot access register endpoint

### api/phase2b_routes.mjs
- **Current:** Uses `r` instead of `res` in error handlers (lines 90, 98, 120, 138)
- **Change:** Replace `r.status(500)` with `res.status(500)`
- **Acceptance:** Error responses work correctly

### api/sql_dataset_routes.mjs
- **Current:** RBAC uses `x-user-roles` header (spoofable)
- **Change:** Extract roles from JWT token via `req.user`
- **Acceptance:** Role check uses verified JWT claims

### api/index.js
- **Current:** `cors({ origin: true })` allows all origins
- **Change:** Whitelist specific origins from env var
- **Acceptance:** Only configured origins can make requests

### studio/package.json
- **Current:** `react-router-dom@6.23.1` (vulnerable)
- **Change:** Upgrade to `react-router-dom@6.31.0+`
- **Acceptance:** `npm audit` shows 0 high vulnerabilities

### studio/src/context/AuthContext.jsx
- **Current:** Hardcoded `http://localhost:4000`
- **Change:** Use `import.meta.env.VITE_API_BASE`
- **Acceptance:** API URL is configurable via .env

---

## New Files To Be Created

| File | Purpose |
|------|---------|
| `.github/workflows/ci.yml` | GitHub Actions CI pipeline |
| `api/.env.example` | Document required env vars |
| `api/tests/*.test.js` | Unit tests for API |
| `.eslintrc.js` | ESLint configuration |

---

## Acceptance Criteria (Overall)

- [x] `git status` remains clean (VERIFIED)
- [x] 10+ concrete findings with file-level locations
- [x] 5+ quick wins identified (10 provided)
- [x] Clear phased change plan
- [x] Security audit included
- [x] Dependencies audited
