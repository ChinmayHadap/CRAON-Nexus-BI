# Build/Run Health Notes

## Overview
| Check | Status | Notes |
|-------|--------|-------|
| **API Dependencies** | ✅ Pass | 364 packages, 0 vulnerabilities |
| **Studio Dependencies** | ⚠️ Partial | npm ci failed (EPERM - file lock from running dev server) |
| **API Build** | ✅ N/A | No build step (plain Node.js) |
| **Studio Build** | ❌ Fail | `vite build` failed - vite not in PATH |
| **Tests** | ⚠️ None | No test scripts defined in either package.json |
| **Lint** | ⚠️ None | No lint scripts defined |
| **TypeCheck** | ⚠️ N/A | Project uses JavaScript, not TypeScript |

---

## Commands Executed

### API Install
```bash
cd api && npm ci
# Result: added 364 packages, audited 365 packages in 56s
# Warnings: deprecated inflight@1.0.6, glob@7.2.3, rimraf@2.7.1
# Vulnerabilities: 0
```

### API Audit
```json
{
  "vulnerabilities": {},
  "metadata": {
    "vulnerabilities": { "total": 0 },
    "dependencies": { "prod": 357, "total": 364 }
  }
}
```

### Studio Install
```bash
cd studio && npm ci
# Result: FAILED
# Error: EPERM (Operation not permitted)
# Cause: Dev server running, locking node_modules
```

### Studio Audit
```json
{
  "vulnerabilities": {
    "@remix-run/router": { "severity": "high" },
    "react-router": { "severity": "high" },
    "react-router-dom": { "severity": "high" },
    "esbuild": { "severity": "moderate" }
  }
}
```

### Studio Build
```bash
npm run build
# Result: FAILED
# Error: 'vite' is not recognized
# Cause: node_modules not installed (CI failed)
```

---

## Key Observations

### Deprecation Warnings (API)
- `inflight@1.0.6` - Memory leak, no longer supported
- `glob@7.2.3` - Consider upgrading to glob@9+
- `rimraf@2.7.1` - Use v4+ for modern Node.js

### Security Vulnerabilities (Studio)

| Package | Severity | Issue | Fix Available |
|---------|----------|-------|---------------|
| `@remix-run/router` ≤0.24.2 | **HIGH** | XSS via Open Redirect | Yes (semver-major) |
| `react-router` 6.4.0 - 6.30.2 | **HIGH** | Inherits above | Yes |
| `react-router-dom` 6.4.0 - 6.30.2 | **HIGH** | Inherits above | Yes |
| `esbuild` ≤1.23.1 | **MODERATE** | Dev server read response | Yes (vite 7.3.1) |

### Missing Scripts
- No `test` script in API or Studio
- No `lint` script in either package
- No `typecheck` script (JavaScript project)

---

## Recommendations

1. **Update react-router-dom** to v6.31+ for XSS fix
2. **Add ESLint** configuration for code quality
3. **Add Jest/Vitest** tests for API and Studio
4. **Consider TypeScript** for type safety
5. **Add CI/CD** pipeline (GitHub Actions) for automated checks
