/**
 * Security Test — PHP Deposit Exploit (back9090-1)
 */
import https from 'https';

const BASE = 'back9090-1.onrender.com';

function post(path, body) {
    return new Promise((resolve, reject) => {
        const data = JSON.stringify(body);
        const req = https.request({
            hostname: BASE, path, method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
        }, (res) => {
            let raw = '';
            res.on('data', d => raw += d);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
                catch { resolve({ status: res.statusCode, body: raw.substring(0, 300) }); }
            });
        });
        req.on('error', reject);
        req.setTimeout(12000, () => req.destroy(new Error('Timeout')));
        req.write(data);
        req.end();
    });
}

async function run() {
    console.log('=== PHP Deposit Security Tests (back9090-1) ===\n');

    // TEST 1: No initData → must be rejected (not fall back to user_id)
    console.log('TEST 1: No initData on /verify-deposit (used to fall back to request user_id)');
    const t1 = await post('/api/verify-deposit', {
        tx_ref: 'FAKE-TX-EXPLOIT-' + Date.now(),
        initData: '',
    });
    const t1pass = !t1.body.success && (t1.body.error || t1.body.message || '').toLowerCase().includes('auth');
    console.log(`  Response: ${JSON.stringify(t1.body)}`);
    console.log(`  Result: ${t1pass ? '✅ PASS — Unauthenticated request rejected' : '❌ FAIL — No auth required!'}\n`);

    // TEST 2: Fake tx_ref on /verify-deposit (with invalid initData)
    console.log('TEST 2: Fake tx_ref on /verify-deposit');
    const t2 = await post('/api/verify-deposit', {
        tx_ref: 'FAKE-EXPLOIT-DEP-9999-' + Date.now(),
        initData: 'user=%7B%22id%22%3A999999%7D&auth_date=1000000000&hash=badhash',
    });
    const t2pass = !t2.body.success && !t2.body.new_balance;
    console.log(`  Response: ${JSON.stringify(t2.body)}`);
    console.log(`  Result: ${t2pass ? '✅ PASS — Fake tx_ref rejected' : '❌ FAIL — Should have been rejected!'}\n`);

    // TEST 3: Fabricated tx_ref on /complete-deposit (used to create deposit on-the-fly)
    console.log('TEST 3: Fabricated tx_ref on /complete-deposit (on-the-fly creation exploit)');
    const t3 = await post('/api/complete-deposit', {
        tx_ref: 'FAKE-EXPLOIT-DEP-9999-' + Date.now(),
        amount: 5000,
        initData: '',
    });
    const t3pass = !t3.body.success && !t3.body.verified && !t3.body.new_balance;
    console.log(`  Response: ${JSON.stringify(t3.body)}`);
    console.log(`  Result: ${t3pass ? '✅ PASS — On-the-fly deposit creation blocked' : '❌ FAIL — Deposit created/credited!'}\n`);

    // TEST 4: /complete-deposit with no initData → auth hard-reject
    console.log('TEST 4: No initData on /complete-deposit');
    const t4 = await post('/api/complete-deposit', {
        tx_ref: 'DEP-some-real-looking-ref',
        amount: 1000,
        initData: '',
    });
    const t4pass = !t4.body.success && !t4.body.verified;
    console.log(`  Response: ${JSON.stringify(t4.body)}`);
    console.log(`  Result: ${t4pass ? '✅ PASS — Unauthenticated /complete-deposit rejected' : '❌ FAIL!'}\n`);

    const allPass = t1pass && t2pass && t3pass && t4pass;
    console.log('=== Summary ===');
    console.log(allPass
        ? '✅ ALL 4 TESTS PASSED — PHP exploit is fully patched on back9090-1'
        : '❌ SOME TESTS FAILED — Review above output'
    );
}

run().catch(err => { console.error('Runner error:', err.message); process.exit(1); });
