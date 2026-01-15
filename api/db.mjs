import initSqlJs from "sql.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize DB
let db = null;

export async function initDB() {
    if (db) return db;

    const SQL = await initSqlJs({
        locateFile: (file) => path.resolve("node_modules/sql.js/dist", file)
    });

    const dbPath = path.resolve(path.join(__dirname, "db/nexus_demo.sqlite"));

    // Create DB directory if it doesn't exist (though db file presumably exists)
    const dbDir = path.dirname(dbPath);
    if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
    }

    if (fs.existsSync(dbPath)) {
        const dbBytes = fs.readFileSync(dbPath);
        db = new SQL.Database(new Uint8Array(dbBytes));
        console.log("Database loaded from", dbPath);
    } else {
        db = new SQL.Database();
        console.log("Created new in-memory database (file not found at " + dbPath + ")");
        // Create schema for demo if needed
        initSchema();
    }

    return db;
}

export function getDB() {
    if (!db) throw new Error("Database not initialized. Call initDB() first.");
    return db;
}

export function runQuery(sql, params = []) {
    if (!db) throw new Error("Database not initialized");
    const stmt = db.prepare(sql);

    // Bind parameters
    // sql.js expects object for named params (e.g. $param) or array for ?
    // improved binding to handle mixing if needed, but usually we pass object
    stmt.bind(params);

    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
}

export function runUpdate(sql, params = []) {
    if (!db) throw new Error("Database not initialized");
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const result = stmt.step();
    const lastInsertRowid = db.exec("SELECT last_insert_rowid()")[0]?.values[0]?.[0];
    stmt.free();

    // Persist to disk
    try {
        const data = db.export();
        const buffer = Buffer.from(data);
        const dbPath = path.resolve(path.join(__dirname, "db/nexus_demo.sqlite"));
        fs.writeFileSync(dbPath, buffer);
    } catch (err) {
        console.error("Failed to save database to disk:", err);
    }

    return { result, lastInsertRowid };
}

function initSchema() {
    // Basic schema for demo if starting from scratch
    db.run(`
        CREATE TABLE IF NOT EXISTS rpt_Sales (
            DocEntry INTEGER PRIMARY KEY,
            DocNum INTEGER,
            DocDate TEXT,
            CardCode TEXT,
            CardName TEXT,
            BranchCode TEXT,
            GSTIN TEXT,
            DocTotal REAL
        );
    `);
}
