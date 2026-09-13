import https from 'https';

const HOST = 'padmin121-1.onrender.com';
const TOKEN = 'paxyo2026';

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
    console.log('=== Paxyo Admin Broadcast Details Verification ===\n');

    console.log('TEST: GET /api/admin/broadcasts/31/messages');
    const t = await request('GET', '/api/admin/broadcasts/31/messages');
    console.log(`  Status: ${t.status}`);
    console.log(`  Body: ${JSON.stringify(t.body).substring(0, 300)}`);
    console.log(`  Result: ${t.status === 200 && Array.isArray(t.body) ? '✅ PASS' : '❌ FAIL'}`);
}

run().catch(err => {
    console.error('Verification script error:', err.message);
});
