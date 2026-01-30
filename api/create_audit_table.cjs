const sql = require('mssql');

const config = {
    user: process.env.DB_USER || 'SA',
    password: process.env.DB_PASSWORD || 'sql@2019',
    server: process.env.DB_HOST || '192.168.0.4',
    database: process.env.DB_NAME || 'CRAON_Nexus_BI',
    options: {
        encrypt: false,
        trustServerCertificate: true,
        enableArithAbort: true
    }
};

async function createAuditTable() {
    try {
        await sql.connect(config);
        console.log('✅ Connected to Database');

        const createTableQuery = `
            IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[AuditLogs]') AND type in (N'U'))
            BEGIN
                CREATE TABLE [dbo].[AuditLogs](
                    [id] [int] IDENTITY(1,1) NOT NULL,
                    [event_type] [varchar](50) NOT NULL,
                    [entity_type] [varchar](50) NULL,
                    [entity_id] [varchar](50) NULL,
                    [user_id] [int] NULL,
                    [username] [varchar](100) NULL,
                    [ip_address] [varchar](50) NULL,
                    [user_agent] [varchar](500) NULL,
                    [attempt_status] [varchar](20) NULL,
                    [description] [nvarchar](max) NULL,
                    [details] [nvarchar](max) NULL,
                    [created_at] [datetime2](7) DEFAULT (getdate()),
                    PRIMARY KEY CLUSTERED ([id] ASC)
                );
                PRINT '✅ AuditLogs table created successfully';
            END
            ELSE
            BEGIN
                PRINT '⚠️ AuditLogs table already exists';
            END
        `;

        await sql.query(createTableQuery);
        await sql.close();
    } catch (err) {
        console.error('❌ Creation Failed:', err);
    }
}

createAuditTable();
