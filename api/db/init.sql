-- CRAON Nexus BI - Database Schema (Updated)

-- Users & Roles
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'Viewer', -- Admin, Editor, Viewer
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

-- Folders (Tree Structure)
CREATE TABLE IF NOT EXISTS folders (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    parent_id INTEGER REFERENCES folders(id) ON DELETE CASCADE,
    color_tag VARCHAR(50), 
    description TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP
);

-- Datasets (Data Sources)
CREATE TABLE IF NOT EXISTS datasets (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL, 
    title VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL, 
    sql_text TEXT, 
    connection_string VARCHAR(255), 
    config JSONB DEFAULT '{}', 
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Saved Reports
CREATE TABLE IF NOT EXISTS reports (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
    dataset_id INTEGER REFERENCES datasets(id), 
    dataset_slug VARCHAR(255), 
    visualization_config JSONB DEFAULT '{}', 
    params JSONB DEFAULT '{}', 
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP
);

-- Dashboards
CREATE TABLE IF NOT EXISTS dashboards (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP
);

-- Dashboard Widgets
CREATE TABLE IF NOT EXISTS dashboard_widgets (
    id SERIAL PRIMARY KEY,
    dashboard_id INTEGER REFERENCES dashboards(id) ON DELETE CASCADE,
    report_id INTEGER REFERENCES reports(id) ON DELETE CASCADE,
    layout JSONB DEFAULT '{"x":0,"y":0,"w":6,"h":4}', 
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Initial Seed Data
INSERT INTO users (email, password_hash, role) VALUES 
('admin@craon.com', '$2b$10$EpIxT9...hashed_password...', 'Admin')
ON CONFLICT DO NOTHING;

INSERT INTO folders (name, color_tag) VALUES 
('Finance', '#EF4444'),
('Sales', '#10B981'),
('Operations', '#3B82F6')
ON CONFLICT DO NOTHING;
