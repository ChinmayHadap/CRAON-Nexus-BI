import express from "express";
import cors from "cors";
import morgan from "morgan";
import compression from "compression";
import authRoutes from './auth_routes.mjs';
import phase2b from './phase2b_routes.mjs';
import folderRoutes from './folder_routes.mjs';
import { getPool } from './db/mssql_client.mjs';
import { requestIdMiddleware, errorHandler, notFoundHandler } from './error_handler.mjs';
import { generalLimiter } from './rate_limiter.mjs';
import { validateEnvironment, printConfigSummary } from './env_validator.mjs';

// Validate environment variables before starting
console.log('🔍 Validating environment configuration...\n');
const config = validateEnvironment();
printConfigSummary(config);

const app = express();
app.use(compression());

// F-003 Fix: Restrict CORS to explicit allowed origins
const allowedOrigins = [
  'http://localhost:5173',  // Vite dev server
  'http://localhost:3000',  // Alternative dev port
  process.env.CORS_ORIGIN   // Production origin from env
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, curl)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('CORS not allowed'), false);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-user-roles', 'x-user-email'],
  credentials: true
}));
app.use(express.json());
app.use(morgan("dev"));

// Apply request ID tracking
app.use(requestIdMiddleware);

// Apply general rate limiting
app.use(generalLimiter);

// Initialize MSSQL Connection
(async () => {
  try {
    await getPool();
    console.log("✅ MSSQL Database Connected");
    await initScheduler();
  } catch (err) {
    console.error("❌ MSSQL Connection Failed", err);
    // Don't exit process, let it try to reconnect on request or manual fix
  }
})();

// Health Check
app.get("/api/health", (req, res) => res.json({ ok: true, db: "MSSQL" }));

// Routes
// Routes
import sqlDatasetRoutes from './sql_dataset_routes.mjs';
import scheduledReportsRoutes from './scheduled_reports_routes.mjs';
import { initScheduler } from './scheduler.mjs';

// Routes
app.use(authRoutes);
app.use(phase2b);
app.use(folderRoutes);
app.use(sqlDatasetRoutes);
app.use(scheduledReportsRoutes);

// Datasets Proxy (Consolidated into phase2b mostly, but kept for compatibility if specific logic exists)
// The new logic uses 'datasets' table which is handled by phase2b execute logic.
// We might add a route to listing datasets if phase2b doesn't cover it fully in the way frontend expects.
// Frontend calls /api/datasets. Let's add that here or in phase2b.
// Let's add a simple one here for now to ensure dropdown works.

import { query } from './db/mssql_client.mjs';

app.get("/api/datasets", async (req, res) => {
  try {
    const result = await query("SELECT id, name, title, type, sql_text, config FROM datasets ORDER BY title ASC");
    res.json(result.rows.map(d => ({
      ...d,
      parameters: typeof d.config === 'string' ? (JSON.parse(d.config).parameters || []) : []
    })));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 404 handler for unknown routes
app.use(notFoundHandler);

// Centralized error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 4000;

// Only start server if run directly
import { fileURLToPath } from 'url';
if (process.argv[1] === fileURLToPath(import.meta.url) || process.argv[1].endsWith('index.js')) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🚀 CRAON Nexus API Server Started Successfully`);
    console.log(`${'='.repeat(60)}`);
    console.log(`📡 API Server: http://localhost:${PORT}`);
    console.log(`📊 Health Check: http://localhost:${PORT}/api/health`);
    console.log(`🔐 Environment: ${config.nodeEnv}`);
    console.log(`${'='.repeat(60)}\n`);
  });
}

export default app;