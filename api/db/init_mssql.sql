-- CRAON Nexus BI - MSSQL Database Schema

-- Create Database if not exists (Manual step usually, but included)
-- IF NOT EXISTS(SELECT * FROM sys.databases WHERE name = 'CRAON_Nexus_BI')
-- BEGIN
--     CREATE DATABASE CRAON_Nexus_BI
-- END
-- GO
-- USE CRAON_Nexus_BI
-- GO

-- Users
IF OBJECT_ID('dbo.users', 'U') IS NULL
CREATE TABLE users (
    id INT IDENTITY(1,1) PRIMARY KEY,
    email NVARCHAR(255) NOT NULL UNIQUE,
    password_hash NVARCHAR(255) NOT NULL,
    role NVARCHAR(50) DEFAULT 'Viewer',
    created_at DATETIME DEFAULT GETDATE(),
    last_login DATETIME,
    is_active BIT DEFAULT 1,
    failed_login_attempts INT DEFAULT 0 NOT NULL,
    locked_until DATETIME NULL
);

-- Folders
IF OBJECT_ID('dbo.folders', 'U') IS NULL
CREATE TABLE folders (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(255) NOT NULL,
    parent_id INT FOREIGN KEY REFERENCES folders(id), -- No CASCADE delete by default in MSSQL usually safely
    color_tag NVARCHAR(50),
    description NVARCHAR(MAX),
    created_by INT FOREIGN KEY REFERENCES users(id),
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME
);

-- Datasets
IF OBJECT_ID('dbo.datasets', 'U') IS NULL
CREATE TABLE datasets (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(255) NOT NULL UNIQUE,
    title NVARCHAR(255) NOT NULL,
    type NVARCHAR(50) NOT NULL,
    sql_text NVARCHAR(MAX),
    connection_string NVARCHAR(255),
    config NVARCHAR(MAX) DEFAULT '{}', -- Store JSON as string
    created_at DATETIME DEFAULT GETDATE()
);

-- Reports
IF OBJECT_ID('dbo.reports', 'U') IS NULL
CREATE TABLE reports (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(255) NOT NULL,
    description NVARCHAR(MAX),
    folder_id INT FOREIGN KEY REFERENCES folders(id) ON DELETE SET NULL,
    dataset_id INT FOREIGN KEY REFERENCES datasets(id),
    dataset_slug NVARCHAR(255),
    visualization_config NVARCHAR(MAX) DEFAULT '{}',
    params NVARCHAR(MAX) DEFAULT '{}',
    created_by INT FOREIGN KEY REFERENCES users(id),
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME
);

-- Dashboards
IF OBJECT_ID('dbo.dashboards', 'U') IS NULL
CREATE TABLE dashboards (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(255) NOT NULL,
    description NVARCHAR(MAX),
    created_by INT FOREIGN KEY REFERENCES users(id),
    created_at DATETIME DEFAULT GETDATE(),
    updated_at DATETIME
);

-- Widgets
IF OBJECT_ID('dbo.dashboard_widgets', 'U') IS NULL
CREATE TABLE dashboard_widgets (
    id INT IDENTITY(1,1) PRIMARY KEY,
    dashboard_id INT FOREIGN KEY REFERENCES dashboards(id) ON DELETE CASCADE,
    report_id INT FOREIGN KEY REFERENCES reports(id) ON DELETE CASCADE,
    layout NVARCHAR(MAX) DEFAULT '{"x":0,"y":0,"w":6,"h":4}',
    added_at DATETIME DEFAULT GETDATE()
);

-- Seed Data
IF NOT EXISTS (SELECT * FROM users WHERE email = 'admin@craon.com')
INSERT INTO users (email, password_hash, role) VALUES 
('admin@craon.com', '$2b$10$EpIxT9...hashed_password...', 'Admin');

IF NOT EXISTS (SELECT * FROM folders WHERE name = 'Finance')
INSERT INTO folders (name, color_tag) VALUES 
('Finance', '#EF4444'),
('Sales', '#10B981'),
('Operations', '#3B82F6');

-- Seed Datasets (Client SPs)
IF NOT EXISTS (SELECT * FROM datasets WHERE name = 'ap_batch_cost')
INSERT INTO datasets (name, title, type, sql_text) VALUES 
('ap_batch_cost', 'AP Invoice Batch Cost', 'sql', 'EXEC MIL_Live.dbo.usp_GetAPInvoiceBatchCost @FromDate, @ToDate');
