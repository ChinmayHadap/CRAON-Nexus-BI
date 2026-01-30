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

async function checkUsers() {
    try {
        await sql.connect(config);
        const result = await sql.query('SELECT * FROM users');
        console.log('--- Users Found: ' + result.recordset.length + ' ---');
        if (result.recordset.length > 0) {
            console.log('Schema Columns:', Object.keys(result.recordset[0]));
            result.recordset.forEach(u => {
                console.log(`ID: ${u.id}, Email: ${u.email}, Role: ${u.role}, Active: ${u.is_active}`);
            });
        }
        await sql.close();
    } catch (err) {
        console.error('Check Users Failed:', err);
    }
}

checkUsers();
