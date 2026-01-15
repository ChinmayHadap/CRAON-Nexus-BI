import { query } from './db/mssql_client.mjs';

const newSql = 'EXEC MIL_Live.dbo.usp_GetAPInvoiceBatchCost @FromDate, @ToDate';

try {
    await query('UPDATE datasets SET sql_text = @p1 WHERE name = @p2', [newSql, 'ap_batch_cost']);
    console.log('✅ Dataset updated successfully');

    // Verify
    const result = await query('SELECT name, sql_text FROM datasets WHERE name = @p1', ['ap_batch_cost']);
    console.log('Current sql_text:', result.rows[0].sql_text);
} catch (e) {
    console.error('❌ Error:', e.message);
}

process.exit(0);
