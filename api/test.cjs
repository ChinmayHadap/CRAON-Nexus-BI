try {
    const sql = require('mssql');
    console.log('MSSQL required successfully');
    console.log('Keys:', Object.keys(sql));
} catch (err) {
    console.error('Failed to require mssql:', err);
}
