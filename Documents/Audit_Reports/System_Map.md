# CRAON-Nexus-BI System Map

## Repository Metadata
| Property | Value |
|----------|-------|
| **GitHub URL** | https://github.com/ChinmayHadap/CRAON-Nexus-BI |
| **Default Branch** | `main` (active: `phase-3`) |
| **Last Commit** | 2026-01-15 |
| **Release Tags** | None found |
| **CI/CD** | Not present (no `.github/workflows`) |
| **License** | MIT |
| **Version** | 4.5.0 (Phase 2B Complete) |

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| **Backend Runtime** | Node.js 18+ |
| **Backend Framework** | Express 4.18.2 |
| **Primary Database** | MSSQL (via `mssql` 12.2.0) |
| **Fallback DB** | SQLite (via `sql.js` 1.10.3) |
| **Authentication** | JWT (`jsonwebtoken` 9.0.3) + bcrypt |
| **Frontend Framework** | React 18.2.0 |
| **Build Tool** | Vite 5.0.12 |
| **Styling** | TailwindCSS 3.4.1 |
| **Charting** | Chart.js 4.5.1 + react-chartjs-2 |
| **SQL Editor** | Monaco Editor |
| **PDF Generation** | pdfkit + Puppeteer |
| **Email** | nodemailer |
| **Scheduling** | node-cron |

---

## Folder Structure

```
craon-nexus-reports/
├── api/                      # Express Backend API
│   ├── index.js             # Entry point, route mounting
│   ├── auth_routes.mjs      # Login, register, /me endpoints
│   ├── auth_middleware.mjs  # JWT verification middleware
│   ├── phase2b_routes.mjs   # Reports, dashboards, widgets CRUD
│   ├── folder_routes.mjs    # Folder organization for reports
│   ├── sql_dataset_routes.mjs # Ad-hoc SQL dataset management
│   ├── sql_validator.mjs    # SQL security validation
│   ├── parameter_parser.mjs # SQL parameter extraction
│   ├── scheduler.mjs        # Cron-based report scheduling
│   ├── email_service.mjs    # SMTP email sending
│   ├── pdf_service.mjs      # PDF generation
│   ├── cache_service.mjs    # In-memory caching
│   ├── export_utils.mjs     # CSV/XLSX export
│   ├── db/                  # Database clients & schemas
│   │   ├── mssql_client.mjs # MSSQL connection pool
│   │   ├── postgres_client.mjs # PostgreSQL client (unused)
│   │   └── *.sql            # Schema initialization scripts
│   └── scripts/             # Migration & utility scripts
├── studio/                   # React Frontend (Vite)
│   ├── src/
│   │   ├── main.jsx         # App entry, routing
│   │   ├── context/         # AuthContext (JWT state)
│   │   ├── components/      # 24 UI components
│   │   ├── pages/           # 11 page components
│   │   └── utils/           # Shared utilities
│   └── *.config.js          # Vite, PostCSS, Tailwind config
├── db/                       # JSON-file fallback storage
├── docs/                     # Documentation files
├── Documents/                # Strategy & analysis docs
└── docker-compose.yml        # PostgreSQL + Adminer setup
```

---

## Entry Points

| Type | Path | Purpose |
|------|------|---------|
| **API Server** | `api/index.js` | Express server on port 4000 |
| **Frontend App** | `studio/src/main.jsx` | React SPA on port 5173 |
| **Scheduler** | `api/scheduler.mjs` | Cron jobs (disabled by default) |
| **Admin Setup** | `api/setup_admin.mjs` | Creates default admin user |

---

## Runtime Dependencies

| Dependency | Configuration |
|------------|---------------|
| **MSSQL Server** | `DB_HOST` (default: 192.168.0.4), `DB_USER` (SA), `DB_PASSWORD`, `DB_NAME` |
| **SMTP Server** | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_PORT`, `SMTP_FROM` |
| **JWT Secret** | `JWT_SECRET` (has hardcoded fallback) |
| **Scheduler** | `SCHEDULER_ENABLED=true` to activate |
| **API URL** | `VITE_API_BASE` in studio/.env |

---

## Main Data Flows

```mermaid
flowchart TD
    A[User Browser] -->|HTTP| B[React Studio]
    B -->|REST API| C[Express API]
    C -->|Auth| D[JWT Middleware]
    D -->|Query| E[MSSQL Client]
    E -->|SQL| F[MSSQL Database]
    
    C -->|Cache| G[NodeCache]
    C -->|Export| H[ExcelJS/PDFKit]
    C -->|Email| I[Nodemailer]
    
    J[Scheduler] -->|Cron| C
```

---

## API Endpoint Summary

| Category | Count | Auth Required |
|----------|-------|---------------|
| Auth (`/api/auth/*`) | 3 | Partial |
| Datasets (`/api/datasets/*`) | 2+ | Role-based |
| Reports (`/api/reports/*`) | 4+ | Yes |
| Dashboards (`/api/dashboards/*`) | 6+ | Yes |
| Folders (`/api/folders/*`) | 6+ | Yes |
| Metadata (`/api/meta/*`) | 2 | No |
