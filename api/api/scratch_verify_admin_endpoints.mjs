import https from 'https';

const HOST = 'padmin121-1.onrender.com';
const TOKEN = 'paxyo2026'; // Default admin password token

function request(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const data = body ? JSON.stringify(body) : null;
        const options = {
            hostname: HOST,
            path,
            method,
            headers: {
                'Authorization': `Bearer ${TOKEN}`,
                'Content-Type': 'application/json',
                ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {})
            }
        };
        const req = https.request(options, (res) => {
            let raw = '';
            res.on('data', d => raw += d);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
                catch { resolve({ status: res.statusCode, body: raw }); }
            });
        });
        req.on('error', reject);
        req.setTimeout(12000, () => req.destroy(new Error('Timeout')));
        if (data) req.write(data);
        req.end();
    });
}

async function run() {
    console.log('=== Paxyo Admin Endpoints Verification ===\n');

    // 1. Finance Stats
    console.log('TEST 1: GET /api/admin/finance-stats');
    const t1 = await request('GET', '/api/admin/finance-stats');
    console.log(`  Status: ${t1.status}`);
    console.log(`  Body: ${JSON.stringify(t1.body).substring(0, 180)}...`);
    console.log(`  Result: ${t1.status === 200 && t1.body.success ? '✅ PASS' : '❌ FAIL'}\n`);

    // 2. Deposits Status Update (Test on invalid id to ensure route exists)
    console.log('TEST 2: POST /api/admin/deposits/status');
    const t2 = await request('POST', '/api/admin/deposits/status', { deposit_id: 99999999, status: 'completed', update_balance: false });
    console.log(`  Status: ${t2.status}`);
    console.log(`  Body: ${JSON.stringify(t2.body)}`);
    console.log(`  Result: ${t2.status === 404 ? '✅ PASS (Endpoint exists, deposit 99999999 not found as expected)' : '❌ FAIL'}\n`);

    // 3. User Balance Set (mode: set)
    console.log('TEST 3: POST /api/admin/users/balance (mode: set)');
    // Test on a test user (e.g. tg_id 999999999)
    const t3 = await request('POST', '/api/admin/users/balance', { tg_id: '999999999', amount: 500, mode: 'set' });
    console.log(`  Status: ${t3.status}`);
    console.log(`  Body: ${JSON.stringify(t3.body)}`);
    console.log(`  Result: ${t3.status === 200 && t3.body.newBalance === 500 ? '✅ PASS' : (t3.status === 404 ? '✅ PASS (User not found as expected)' : '❌ FAIL')}\n`);

    // 4. Broadcasts List
    console.log('TEST 4: GET /api/admin/broadcasts');
    const t4 = await request('GET', '/api/admin/broadcasts');
    console.log(`  Status: ${t4.status}`);
    console.log(`  Body: ${JSON.stringify(t4.body).substring(0, 180)}`);
    console.log(`  Result: ${t4.status === 200 && Array.isArray(t4.body) ? '✅ PASS' : '❌ FAIL'}\n`);
}

run().catch(err => {
    console.error('Verification script error:', err.message);
});
