// Load environment variables FIRST before any other imports
import 'dotenv/config';

import express from "express";
import cors from "cors";
import morgan from "morgan";
import compression from "compression";
import helmet from "helmet";
import authRoutes from './auth_routes.mjs';
import phase2b from './phase2b_routes.mjs';
import folderRoutes from './folder_routes.mjs';
import { getPool } from './db/mssql_client.mjs';
import {
  correlationIdMiddleware,
  requestLoggingMiddleware,
  enhancedErrorHandler,
  notFoundHandler,
  setupProcessErrorHandlers
} from './enhanced_error_handler.mjs';
import { logger } from './logger.mjs';
import { responseHelpers } from './response_formatter.mjs';
import { generalLimiter } from './rate_limiter.mjs';
import { validateEnvironment, printConfigSummary } from './env_validator.mjs';
import {
  validateContentType,
  preventParameterPollution,
  sanitizeBody,
  preventNoSQLInjection
} from './request_validator.mjs';

// Setup process-level error handlers
setupProcessErrorHandlers();

// Validate environment variables before starting
logger.info('🔍 Validating environment configuration...\n');
const config = validateEnvironment();
printConfigSummary(config);

const app = express();

// SECURITY: Apply Helmet security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"], // Allow inline styles for UI frameworks
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false, // Allow embedding for PDF/Excel exports
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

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
  allowedHeaders: ['Content-Type', 'Authorization', 'x-user-roles', 'x-user-email', 'x-source-id'],
  credentials: true
}));
// SECURITY: Request body parsing with size limit
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Morgan is replaced by enhanced request logging
// app.use(morgan("dev"));

// Apply correlation ID tracking and request/response logging
app.use(correlationIdMiddleware);
app.use(requestLoggingMiddleware);

// Add response helpers to all routes
app.use(responseHelpers);

// SECURITY: Input validation and sanitization middleware
app.use(validateContentType);
app.use(preventParameterPollution);
app.use(sanitizeBody);
app.use(preventNoSQLInjection);

// Apply general rate limiting
app.use(generalLimiter);

// Initialize MSSQL Connection
(async () => {
  try {
    await getPool();
    logger.info("✅ MSSQL Database Connected");
    await initScheduler();
  } catch (err) {
    logger.error({ err }, "❌ MSSQL Connection Failed");
    // Don't exit process, let it try to reconnect on request or manual fix
  }
})();

// Health Check
app.get("/api/health", (req, res) => {
  res.sendSuccess({ ok: true, db: "MSSQL" });
});

// Routes
import sqlDatasetRoutes from './sql_dataset_routes.mjs';
import scheduledReportsRoutes from './scheduled_reports_routes.mjs';
import cacheRoutes from './cache_routes.mjs';
import dbMetaRoutes from './routes/db_meta_routes.mjs';
import { initScheduler } from './scheduler.mjs';

// Batch 13: Advanced Features Routes (Stub implementations)
import notificationRoutes from './routes/notification_routes.mjs';
import userActivityRoutes from './routes/user_activity_routes.mjs';
import analyticsRoutes from './routes/analytics_routes.mjs';

// Production Middleware & Jobs
import { requestLogger } from './middleware/request_logger.mjs';
import { errorTracker } from './middleware/error_tracker.mjs';
import healthRoutes from './routes/health_routes.mjs';
import { startNotificationCleanup } from './jobs/cleanup_notifications.mjs';

// Register Health Routes (before others)
app.use('/', healthRoutes);

import reportRoutes from './routes/report_routes.mjs';
app.use('/api/reports', reportRoutes);

// Register Request Logger (before routes)
app.use(requestLogger);

// Start Cleanup Job (Production only)
if (process.env.NODE_ENV === 'production') {
  startNotificationCleanup();
}

// Routes
app.use(authRoutes);
app.use(phase2b);
app.use(folderRoutes);
app.use(sqlDatasetRoutes);
app.use(scheduledReportsRoutes);
app.use(cacheRoutes);
app.use('/api', dbMetaRoutes);

// Batch 13: Advanced Features
// Note: These routes don't have /api prefix because frontend calls them without it
app.use('/notifications', notificationRoutes);
app.use('/user', userActivityRoutes);
app.use('/api/analytics', analyticsRoutes);

// Register Error Tracker (after routes, before error handler)
app.use(errorTracker);

// Multi-Source Routes (TEMPORARILY DISABLED FOR DEBUGGING)
// import multiSourceRoutes from './routes/multisource_examples.mjs';
// app.use('/api', multiSourceRoutes);

// Multi-Source Extras Routes (TEMPORARILY DISABLED FOR DEBUGGING)
// import paramProvidersOverrides from './routes/param_providers_overrides.mjs';
// import reportsMulti from './routes/reports_multi.mjs';
// app.use('/api', paramProvidersOverrides);
// app.use('/api', reportsMulti);



// Meta Routes - already imported above, just use it
app.use('/api/meta', dbMetaRoutes);

// Datasets Proxy (Consolidated into phase2b mostly, but kept for compatibility if specific logic exists)
// The new logic uses 'datasets' table which is handled by phase2b execute logic.
// We might add a route to listing datasets if phase2b doesn't cover it fully in the way frontend expects.
// Frontend calls /api/datasets. Let's add that here or in phase2b.
// Let's add a simple one here for now to ensure dropdown works.

import { query } from './db/mssql_client.mjs';

app.get("/api/datasets", async (req, res, next) => {
  try {
    const result = await query("SELECT id, name, title, type, sql_text, config FROM datasets ORDER BY title ASC");
    const datasets = result.rows.map(d => ({
      ...d,
      parameters: typeof d.config === 'string' ? (JSON.parse(d.config).parameters || []) : []
    }));
    res.sendSuccess(datasets);
  } catch (e) {
    next(e);
  }
});

// 404 handler for unknown routes
app.use(notFoundHandler);

// Enhanced centralized error handler (must be last)
app.use(enhancedErrorHandler);

const PORT = process.env.PORT || 4000;

// Graceful Shutdown
import { closePool } from './db/mssql_client.mjs';

async function shutdown() {
  logger.info('\n🛑 Shutting down server...');
  await closePool();
  process.exit(0);
}

// Graceful shutdown handlers (after process error handlers)
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Only start server if run directly
import { fileURLToPath } from 'url';
if (process.argv[1] === fileURLToPath(import.meta.url) || process.argv[1].endsWith('index.js')) {
  app.listen(PORT, '0.0.0.0', () => {
    logger.info(`\n${'='.repeat(60)}`);
    logger.info(`🚀 CRAON Nexus API Server Started Successfully`);
    logger.info(`${'='.repeat(60)}`);
    logger.info(`📡 API Server: http://localhost:${PORT}`);
    logger.info(`📊 Health Check: http://localhost:${PORT}/api/health`);
    logger.info(`🔐 Environment: ${config.nodeEnv}`);
    logger.info(`${'='.repeat(60)}\n`);
  });
}

export default app;