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

async function checkAuditSchema() {
    try {
        await sql.connect(config);
        // Try to select from AuditLogs to see if it exists and what columns it has
        try {
            const result = await sql.query('SELECT TOP 1 * FROM AuditLogs');
            console.log('✅ AuditLogs table exists');
            if (result.recordset.length > 0) {
                console.log('Columns:', Object.keys(result.recordset[0]));
            } else {
                // If empty, get columns from sys.columns
                const cols = await sql.query("SELECT name FROM sys.columns WHERE object_id = OBJECT_ID('AuditLogs')");
                console.log('Columns:', cols.recordset.map(c => c.name));
            }
        } catch (err) {
            console.error('❌ Error querying AuditLogs:', err.message);
        }
        await sql.close();
    } catch (err) {
        console.error('Connection Failed:', err);
    }
}

checkAuditSchema();
