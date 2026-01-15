import { query } from './db/mssql_client.mjs';
import { substituteParameters } from './parameter_parser.mjs';

const testCases = [
    {
        name: 'Test 1: Current logic (broken)',
        sql: 'EXEC sp_sales_register @FromDate=@FromDate, @ToDate=@ToDate',
        params: { FromDate: '2025-12-01', ToDate: '2025-12-31' }
    },
    {
        name: 'Test 2: With spaces around = (correct)',
        sql: 'EXEC sp_sales_register @FromDate = @FromDate, @ToDate = @ToDate',
        params: { FromDate: '2025-12-01', ToDate: '2025-12-31' }
    }
];

for (const test of testCases) {
    console.log(`\n${test.name}`);
    const finalSql = substituteParameters(test.sql, test.params);
    console.log('Generated SQL:', finalSql);

    try {
        await query(finalSql);
        console.log('✅ SUCCESS');
    } catch (e) {
        console.log('❌ ERROR:', e.message);
    }
}

process.exit(0);
