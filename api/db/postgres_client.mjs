import pg from 'pg';

const { Pool } = pg;

// Configuration from environment or defaults
const dbConfig = {
    user: process.env.DB_USER || 'nexus_user',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'nexus_bi',
    password: process.env.DB_PASSWORD || 'nexus_password',
    port: process.env.DB_PORT || 5432,
    // SSL for production (e.g. Azure/AWS)
    // ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
};

const pool = new Pool(dbConfig);

// Test connection
pool.on('error', (err, client) => {
    console.error('Unexpected error on idle client', err);
    process.exit(-1);
});

export const query = async (text, params) => {
    const start = Date.now();
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    // console.log('executed query', { text, duration, rows: res.rowCount });
    return res;
};

export const getClient = async () => {
    const client = await pool.connect();
    const query = client.query;
    const release = client.release;
    // monkey patch the query method to keep track of the last query executed
    client.query = (...args) => {
        client.lastQuery = args;
        return query.apply(client, args);
    };
    client.timeout = 10000;
    return client;
};

export default {
    query,
    getClient
};
