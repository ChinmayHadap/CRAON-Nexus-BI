-- Create schema if it doesn't exist
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = 'nexus')
BEGIN
    EXEC('CREATE SCHEMA nexus')
END
GO

-- Create DataSources table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'DataSources' AND schema_id = SCHEMA_ID('nexus'))
BEGIN
    CREATE TABLE nexus.DataSources (
        SourceId VARCHAR(40) PRIMARY KEY,
        DisplayName NVARCHAR(100) NOT NULL,
        Engine VARCHAR(20) NOT NULL CHECK (Engine IN ('mssql', 'hana')),
        Host NVARCHAR(255) NOT NULL,
        Port INT NULL,
        DatabaseName NVARCHAR(100) NOT NULL,
        UserName NVARCHAR(100) NOT NULL,
        SecretRef VARCHAR(100) NOT NULL, -- Environment variable name for password
        SchemaPrefix NVARCHAR(50) NULL,
        OptionsJson NVARCHAR(MAX) NULL, -- JSON string for additional connection options
        IsEnabled BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE(),
        UpdatedAt DATETIME2 NOT NULL DEFAULT GETDATE()
    )
END
GO

-- Insert default SQL Server data source (CRAON Nexus BI)
IF NOT EXISTS (SELECT * FROM nexus.DataSources WHERE SourceId = 'DEFAULT')
BEGIN
    INSERT INTO nexus.DataSources (
        SourceId,
        DisplayName,
        Engine,
        Host,
        Port,
        DatabaseName,
        UserName,
        SecretRef,
        SchemaPrefix,
        OptionsJson,
        IsEnabled
    )
    VALUES (
        'DEFAULT',
        'CRAON Nexus BI (MSSQL)',
        'mssql',
        '192.168.0.4',
        1433,
        'CRAON_Nexus_BI',
        'sa',
        'DEFAULT_DB_PASSWORD', -- This env var should be set in .env
        'dbo',
        '{"encrypt":false,"trustServerCertificate":true}',
        1
    )
END
GO

-- Insert SAP B1 data source (if you have SAP B1 database)
IF NOT EXISTS (SELECT * FROM nexus.DataSources WHERE SourceId = 'SAPB1')
BEGIN
    INSERT INTO nexus.DataSources (
        SourceId,
        DisplayName,
        Engine,
        Host,
        Port,
        DatabaseName,
        UserName,
        SecretRef,
        SchemaPrefix,
        OptionsJson,
        IsEnabled
    )
    VALUES (
        'SAPB1',
        'SAP Business One',
        'mssql',
        '192.168.0.4',
        1433,
        'SBO_DEMO', -- Replace with your SAP B1 database name
        'sa',
        'SAPB1_DB_PASSWORD', -- This env var should be set in .env
        'dbo',
        '{"encrypt":false,"trustServerCertificate":true}',
        1
    )
END
GO

SELECT * FROM nexus.DataSources
GO
