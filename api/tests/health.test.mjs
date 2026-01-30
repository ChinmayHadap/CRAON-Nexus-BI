import test from 'node:test';
import assert from 'node:assert';
import app from '../index.js';
import http from 'http';

// Helper to start/stop server for tests
const startServer = () => new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, () => resolve(server)); // Random port
});

test('API Health Check', async (t) => {
    let server;
    try {
        server = await startServer();
        const port = server.address().port;
        const baseUrl = `http://localhost:${port}`;

        await t.test('GET /api/health returns 200', async () => {
            const res = await fetch(`${baseUrl}/api/health`);
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.ok, true);
        });

    } finally {
        if (server) server.close();
        // Force exit because DB pool might be open
        process.exit(0);
    }
});
