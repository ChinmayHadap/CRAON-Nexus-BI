const BASE_URL = 'http://localhost:4000/api';

async function runTests() {
    try {
        console.log('Starting Auth Tests...');

        // 0. Seed Admin (Skipped, assume seeded or user exists)

        // 1. Login as Admin
        console.log('\n--- Test: Login Admin ---');
        // Try localhost admin first
        let loginRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'admin@localhost', password: 'admin123' })
        });

        let adminData;
        if (!loginRes.ok) {
            // Try craon admin
            console.log('Localhost admin failed, trying admin@craon.com...');
            loginRes = await fetch(`${BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: 'admin@craon.com', password: 'password123' })
            });
        }

        if (loginRes.ok) {
            adminData = await loginRes.json();
            console.log('✅ Admin login successful');
            const token = adminData.token;

            // Proceed with Test 6 (Lockout)
            console.log('\n--- Test 6: Account Lockout Simulation ---');
            const testEmail = `lockout_test_${Date.now()}@user.com`;
            // Create User
            await fetch(`${BASE_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ username: 'lockout_test', email: testEmail, password: 'StrongP@ss123', role: 'Viewer' })
            });
            console.log(`Created user ${testEmail}`);

            // Fail 5 times
            for (let i = 1; i <= 5; i++) {
                const failRes = await fetch(`${BASE_URL}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: testEmail, password: 'wrongpassword' })
                });
                console.log(`Attempt ${i}: ${failRes.status} (Expected 401 or 403)`);
            }

            // 6th Attempt (Correct Password)
            const lockedRes = await fetch(`${BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: testEmail, password: 'StrongP@ss123' })
            });

            if (lockedRes.status === 403) {
                console.log('✅ Account is locked (403)');
            } else {
                console.error(`❌ Expected 403, got ${lockedRes.status}`);
            }

        } else {
            console.error('❌ Admin login failed. Cannot proceed with tests.');
        }

    } catch (err) {
        console.error('❌ Test failed:', err);
    }
}

runTests();
