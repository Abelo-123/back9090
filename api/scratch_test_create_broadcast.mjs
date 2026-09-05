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
    console.log('Testing POST /api/admin/broadcasts...');
    const res = await request('POST', '/api/admin/broadcasts', {
        message: 'Test Broadcast System',
        imageUrl: null,
        btnText: 'Open App 🎵',
        btnUrl: 'https://paxyoo.onrender.com/'
    });
    console.log('Status:', res.status);
    console.log('Body:', res.body);
}

run().catch(console.error);
