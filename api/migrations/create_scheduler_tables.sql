IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'scheduled_reports')
BEGIN
    CREATE TABLE scheduled_reports (
        id INT IDENTITY(1,1) PRIMARY KEY,
        report_id INT NOT NULL,
        schedule NVARCHAR(100) NOT NULL,
        schedule_description NVARCHAR(255),
        format NVARCHAR(20) DEFAULT 'pdf',
        recipients NVARCHAR(MAX), -- JSON array of strings
        subject NVARCHAR(255),
        is_active BIT DEFAULT 1,
        created_by NVARCHAR(100), -- User ID or email
        created_at DATETIME2 DEFAULT GETDATE(),
        updated_at DATETIME2 DEFAULT GETDATE()
    );
END

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'report_executions')
BEGIN
    CREATE TABLE report_executions (
        id INT IDENTITY(1,1) PRIMARY KEY,
        scheduled_report_id INT, -- Can be null if ad-hoc run? Or FK. Let's make it nullable or FK.
        executed_at DATETIME2 DEFAULT GETDATE(),
        status NVARCHAR(50), -- success, failed
        error NVARCHAR(MAX),
        recipients NVARCHAR(MAX)
    );
END
