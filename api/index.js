import express from "express";
import cors from "cors";
import morgan from "morgan";
import compression from "compression";
import authRoutes from './auth_routes.mjs';
import phase2b from './phase2b_routes.mjs';
import folderRoutes from './folder_routes.mjs';
import { getPool } from './db/mssql_client.mjs';

const app = express();
app.use(compression());
app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-user-roles', 'x-user-email']
}));
app.use(express.json());
app.use(morgan("dev"));

// Initialize MSSQL Connection
(async () => {
  try {
    await getPool();
    console.log("✅ MSSQL Database Connected");
  } catch (err) {
    console.error("❌ MSSQL Connection Failed", err);
    // Don't exit process, let it try to reconnect on request or manual fix
  }
})();

// Health Check
app.get("/api/health", (req, res) => res.json({ ok: true, db: "MSSQL" }));

// Routes
import sqlDatasetRoutes from './sql_dataset_routes.mjs';

// Routes
app.use(authRoutes);
app.use(phase2b);
app.use(folderRoutes);
app.use(sqlDatasetRoutes);

// Datasets Proxy (Consolidated into phase2b mostly, but kept for compatibility if specific logic exists)
// The new logic uses 'datasets' table which is handled by phase2b execute logic.
// We might add a route to listing datasets if phase2b doesn't cover it fully in the way frontend expects.
// Frontend calls /api/datasets. Let's add that here or in phase2b.
// Let's add a simple one here for now to ensure dropdown works.

import { query } from './db/mssql_client.mjs';

app.get("/api/datasets", async (req, res) => {
  try {
    const result = await query("SELECT name, title, sql_text FROM datasets");
    res.json(result.rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`🚀 Nexus API (MSSQL) running at http://localhost:${PORT}`));