import { substituteParameters } from './parameter_parser.mjs';

const sql1 = 'EXEC sp_sales_register @FromDate = @FromDate, @ToDate = @ToDate';
const params = { FromDate: '2025-12-01', ToDate: '2025-12-31' };

console.log('Original SQL:', sql1);
console.log('Parameters:', params);
console.log('Result:', substituteParameters(sql1, params));
console.log('');

// The regex in substituteParameters is: /@{paramName}\\b
// This should match @FromDate but NOT match @From in @FromDate
// Let's test if it's working correctly

const testSql = '@FromDate = @FromDate';
const result = testSql.replace(/@FromDate\b/gi, "'2025-12-01'");
console.log('Direct regex test:', result);
