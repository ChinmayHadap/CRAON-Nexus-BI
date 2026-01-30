# CRAON-Nexus-BI Repository Deep Analysis Report

## Executive Summary

| Metric | Value |
|--------|-------|
| **Overall Health** | 🟡 **Yellow** |
| **Critical Issues** | 2 |
| **High Issues** | 4 |
| **Security Vulns** | 14 total |
| **Test Coverage** | 0% |
| **Documentation** | Adequate |

### Top 5 Risks
1. **Hardcoded credentials** (DB password, JWT secret) in source code
2. **Open registration endpoint** allowing anyone to create Admin accounts
3. **Frontend XSS vulnerability** via react-router-dom
4. **No authentication on most routes** despite middleware existing
5. **RBAC relies on spoofable headers** instead of JWT claims

### Top 5 Improvement Opportunities
1. Move all secrets to environment variables (quick win)
2. Add auth middleware to all protected routes
3. Implement proper role extraction from JWT
4. Add automated tests with CI/CD pipeline
5. Upgrade vulnerable dependencies

---

## Repo/System Map

See [System_Map.md](file:///C:/Users/TRUST/.gemini/antigravity/brain/d2b78e69-fff6-4eea-9177-51e3df8b0174/System_Map.md)

---

## Findings (Prioritized)

### Critical

| ID | Title | Area | Location | Effort | Risk |
|----|-------|------|----------|--------|------|
| F-001 | Hardcoded DB Credentials | Security | [mssql_client.mjs:4-14](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/db/mssql_client.mjs#L4-L14) | S | Low |
| F-002 | Hardcoded JWT Secret | Security | [auth_middleware.mjs:3](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/auth_middleware.mjs#L3) | S | Low |

### High

| ID | Title | Area | Location | Effort | Risk |
|----|-------|------|----------|--------|------|
| F-003 | Open User Registration | Security | [auth_routes.mjs:68](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/auth_routes.mjs#L68) | S | Low |
| F-004 | react-router-dom XSS | Security | studio/package.json | S | Med |
| F-005 | Permissive CORS | Security | [index.js:12](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/index.js#L12) | S | Low |
| F-006 | RBAC via Headers | Security | [sql_dataset_routes.mjs:31](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/sql_dataset_routes.mjs#L31) | M | Med |

### Medium

| ID | Title | Area | Location | Effort | Risk |
|----|-------|------|----------|--------|------|
| F-007 | SQL Injection Risk in SP Execution | Security | [phase2b_routes.mjs:194-210](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/phase2b_routes.mjs#L194-L210) | M | Med |
| F-008 | No Rate Limiting | Security | All routes | M | Low |
| F-009 | JWT in localStorage | Security | [AuthContext.jsx:61](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/studio/src/context/AuthContext.jsx#L61) | M | Med |
| F-010 | Missing Error Boundary | Reliability | Many routes | S | Low |
| F-011 | Hardcoded localhost URL | Maintainability | [AuthContext.jsx:24](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/studio/src/context/AuthContext.jsx#L24) | S | Low |

### Code Quality

| ID | Title | Area | Location | Effort | Risk |
|----|-------|------|----------|--------|------|
| F-012 | Typo: `r` instead of `res` | Reliability | [phase2b_routes.mjs:90,98,120,138](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/phase2b_routes.mjs#L90) | S | Low |
| F-013 | Large files (>300 lines) | Maintainability | phase2b_routes.mjs, sql_dataset_routes.mjs | M | Low |
| F-014 | No TypeScript | Maintainability | All files | L | High |
| F-015 | No automated tests | Reliability | Project-wide | L | Med |
| F-016 | Deprecated dependencies | Maintainability | inflight, glob, rimraf | S | Low |

---

## Quick Wins (Do First)

1. ✅ **Remove hardcoded DB fallback** in `mssql_client.mjs` — require env var
2. ✅ **Remove JWT secret fallback** — crash if `JWT_SECRET` missing
3. ✅ **Add `verifyToken` to `/api/auth/register`** endpoint
4. ✅ **Update react-router-dom** to 6.31.0+
5. ✅ **Fix typo** `r` → `res` in phase2b_routes.mjs (4 occurrences)
6. ✅ **Replace `x-user-roles` header** with JWT claim extraction
7. ✅ **Whitelist CORS origins** instead of `origin: true`
8. ✅ **Use env var** for API base URL in AuthContext.jsx
9. ✅ **Add express-rate-limit** to login endpoint
10. ✅ **Remove hardcoded passwords** from setup scripts

---

## Refactor Plan

### Phase 0: Safe (No Breaking Changes)
| Change | Files | Risk |
|--------|-------|------|
| Fix typos | phase2b_routes.mjs | Low |
| Add rate limiting | index.js | Low |
| Use env vars for API URL | AuthContext.jsx | Low |
| Update dependencies | package.json | Low |

### Phase 1: Security Hardening
| Change | Files | Risk |
|--------|-------|------|
| Remove credential fallbacks | mssql_client.mjs | Med |
| Require JWT_SECRET | auth_middleware.mjs, auth_routes.mjs | Med |
| Add auth to register | auth_routes.mjs | Med |
| Fix RBAC to use JWT claims | sql_dataset_routes.mjs, folder_routes.mjs | Med |
| Whitelist CORS | index.js | Med |

### Phase 2: Quality & Testing
| Change | Files | Risk |
|--------|-------|------|
| Add ESLint config | .eslintrc.js | Low |
| Add Vitest for API | api/tests/* | Low |
| Add CI/CD pipeline | .github/workflows/* | Low |
| Consider TypeScript migration | All files | High |

**Rollback Notes:**
- Phase 0: Direct revert, no data impact
- Phase 1: May require env var setup before deployment
- Phase 2: Test-only changes, safe to revert

---

## Testing Gaps

| Area | Current | Proposed |
|------|---------|----------|
| API Unit Tests | None | Jest/Vitest for all routes |
| API Integration | None | Supertest for E2E API flows |
| Frontend Unit | None | React Testing Library |
| E2E Tests | None | Playwright for critical flows |

### Proposed Test Cases

**Auth Module:**
- Login with valid credentials
- Login with invalid password
- Token expiration handling
- Protected route access without token

**Reports Module:**
- Create report with valid params
- Execute SQL dataset
- Export to CSV/XLSX
- Parameter substitution

**Dashboards Module:**
- Create dashboard
- Add widget
- Refresh with filters
- Delete cascade

---

## Verification Checklist

- [x] git status clean (no modifications)
- [x] 10+ concrete findings with file locations
- [x] 10 quick wins identified
- [x] Phased change plan provided
- [x] Security audit completed
- [x] Dependency audit completed
