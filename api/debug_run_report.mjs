
import fetch from 'node-fetch';
import jwt from 'jsonwebtoken';

const secret = 'test_secret_key_minimum_32_characters_long_12345';
const token = jwt.sign({ id: 1, userId: 1, username: 'admin' }, secret, { expiresIn: '1h' });

async function runReport() {
    const url = 'http://localhost:4000/api/reports/26/run';
    const params = {
        parameters: {
            FromDate: '2024-04-01',
            ToDate: '2025-03-31'
        }
    };

    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(params)
        });

        const text = await res.text();
        console.log(`Status: ${res.status}`);
        console.log(`Body: ${text.substring(0, 500)}`); // Print first 500 chars
    } catch (e) {
        console.error(e);
    }
}

runReport();
