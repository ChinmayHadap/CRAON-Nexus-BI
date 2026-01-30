# Security Findings

## Summary
| Severity | Count |
|----------|-------|
| **Critical** | 2 |
| **High** | 4 |
| **Medium** | 5 |
| **Low** | 3 |

---

## Critical Findings

### SEC-001: Hardcoded Database Credentials
| Property | Value |
|----------|-------|
| **Severity** | Critical |
| **Location** | [mssql_client.mjs](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/db/mssql_client.mjs#L4-L14) |

**Observation:**  
Database credentials are hardcoded as fallback defaults:
```javascript
user: process.env.DB_USER || 'SA',
password: process.env.DB_PASSWORD || 'sql@2019',  // ⚠️ EXPOSED
server: process.env.DB_HOST || '192.168.0.4',
```

**Risk:** Exposed SA credentials could allow full database access if repo is public.

**Recommendation:** Remove all fallback credentials; require env vars or fail fast.

---

### SEC-002: Hardcoded JWT Secret
| Property | Value |
|----------|-------|
| **Severity** | Critical |
| **Location** | [auth_middleware.mjs](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/auth_middleware.mjs#L3), [auth_routes.mjs](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/auth_routes.mjs#L8) |

**Observation:**  
JWT secret has a hardcoded fallback:
```javascript
const JWT_SECRET = process.env.JWT_SECRET || 'nexus-secret-key-change-in-production'
```

**Risk:** Anyone can forge valid JWT tokens if this default is used in production.

**Recommendation:** Require `JWT_SECRET` env var; crash on startup if missing.

---

## High Findings

### SEC-003: Default Admin Password in Scripts
| Property | Value |
|----------|-------|
| **Severity** | High |
| **Location** | [setup_admin.mjs](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/setup_admin.mjs#L12), [reset_password.mjs](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/scripts/reset_password.mjs#L7) |

**Observation:**  
Hardcoded passwords in utility scripts:
- `admin123` - Default admin password
- `password123` - Reset password default

**Risk:** Attackers may try these common passwords.

---

### SEC-004: Open User Registration
| Property | Value |
|----------|-------|
| **Severity** | High |
| **Location** | [auth_routes.mjs](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/auth_routes.mjs#L68-L96) |

**Observation:**  
`POST /api/auth/register` has no authentication/authorization check.

**Risk:** Anyone can create accounts with any role including Admin.

**Recommendation:** Add `verifyToken` + `requireRole(['Admin'])` middleware.

---

### SEC-005: Dependency Vulnerabilities (react-router-dom)
| Property | Value |
|----------|-------|
| **Severity** | High |
| **Location** | `studio/package.json` |

**Observation:**  
`react-router-dom@6.23.1` is vulnerable to XSS via Open Redirect (GHSA-67mh).

**Recommendation:** Upgrade to `react-router-dom@6.31.0` or later.

---

### SEC-006: Overly Permissive CORS
| Property | Value |
|----------|-------|
| **Severity** | High |
| **Location** | [index.js](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/index.js#L12-L16) |

**Observation:**  
```javascript
app.use(cors({ origin: true, ... }))
```
Allows requests from any origin.

**Recommendation:** Whitelist specific origins for production.

---

## Medium Findings

### SEC-007: JWT Stored in localStorage
| Property | Value |
|----------|-------|
| **Severity** | Medium |
| **Location** | [AuthContext.jsx](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/studio/src/context/AuthContext.jsx#L61) |

**Observation:**  
JWT token stored in localStorage is vulnerable to XSS attacks.

**Recommendation:** Consider httpOnly cookies or session storage.

---

### SEC-008: Role-Based Checks via Client Header
| Property | Value |
|----------|-------|
| **Severity** | Medium |
| **Location** | [sql_dataset_routes.mjs](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/api/sql_dataset_routes.mjs#L31-L40) |

**Observation:**  
RBAC relies on `x-user-roles` header which can be spoofed:
```javascript
const userRoles = req.header('x-user-roles') || ''
```

**Recommendation:** Extract roles from verified JWT token, not headers.

---

### SEC-009: Docker Compose Hardcoded Credentials
| Property | Value |
|----------|-------|
| **Severity** | Medium |
| **Location** | [docker-compose.yml](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/docker-compose.yml#L9-L11) |

**Observation:**  
```yaml
POSTGRES_USER: nexus_user
POSTGRES_PASSWORD: nexus_password
```

---

### SEC-010: No Rate Limiting
| Property | Value |
|----------|-------|
| **Severity** | Medium |
| **Location** | All API routes |

**Observation:**  
No rate limiting on login or any endpoint.

**Recommendation:** Add `express-rate-limit` to prevent brute force.

---

### SEC-011: Hardcoded API URL in Frontend
| Property | Value |
|----------|-------|
| **Severity** | Medium |
| **Location** | [AuthContext.jsx](file:///e:/Backup/CRAON Nexus Reporting Tool/craon-nexus-reports/studio/src/context/AuthContext.jsx#L24,L47) |

**Observation:**  
Hardcoded `http://localhost:4000` instead of using environment variable.

---

## Low Findings

### SEC-012: Missing HTTPS Enforcement
**Observation:** No HTTPS redirect or HSTS headers configured.

### SEC-013: No Content Security Policy
**Observation:** No CSP headers to prevent XSS.

### SEC-014: Verbose Error Messages
**Observation:** Some error responses expose internal error messages.

---

## Dependency Audit Summary

### API (`npm audit`)
```
0 vulnerabilities
```

### Studio (`npm audit`)
| Package | Severity | Fix |
|---------|----------|-----|
| @remix-run/router | HIGH | vite@7.3.1+ |
| react-router | HIGH | Update |
| react-router-dom | HIGH | 6.31.0+ |
| esbuild | MODERATE | vite@7.3.1+ |
