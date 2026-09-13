/**
 * Security Test — Deposit Exploit Verification
 * Tests that the free-credit exploit is fully patched.
 */
import https from 'https';

const BASE_URL = 'padmin121-1.onrender.com';

function post(path, body) {
    return new Promise((resolve, reject) => {
        const data = JSON.stringify(body);
        const options = {
            hostname: BASE_URL,
            path,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(data),
            },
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
        req.setTimeout(10000, () => { req.destroy(new Error('Timeout')); });
        req.write(data);
        req.end();
    });
}

async function run() {
    console.log('=== Paxyo Deposit Security Tests ===\n');

    // ─── Test 1: Fake tx_ref on /verify-deposit ───────────────
    console.log('TEST 1: Fake tx_ref on /verify-deposit');
    console.log('  Sending a tx_ref that was never created in our DB...');
    const t1 = await post('/api/verify-deposit', {
        tx_ref: 'FAKE-TX-REF-EXPLOIT-' + Date.now(),
        initData: 'user=%7B%22id%22%3A999999999%7D&auth_date=1724000000&hash=fakehash',
    });
    const t1pass = !t1.body.success && !t1.body.new_balance;
    console.log(`  Response: ${JSON.stringify(t1.body)}`);
    console.log(`  Result: ${t1pass ? '✅ PASS — Fake tx_ref correctly rejected' : '❌ FAIL — Fake tx_ref was accepted!'}\n`);

    // ─── Test 2: Fake tx_ref on /complete-deposit ─────────────
    console.log('TEST 2: Fake tx_ref on /complete-deposit');
    console.log('  Sending a fabricated tx_ref with amount...');
    const t2 = await post('/api/complete-deposit', {
        tx_ref: 'FAKE-TX-REF-EXPLOIT-' + Date.now(),
        amount: 1000,
        initData: 'user=%7B%22id%22%3A999999999%7D&auth_date=1724000000&hash=fakehash',
    });
    const t2pass = !t2.body.success && !t2.body.new_balance && !t2.body.verified;
    console.log(`  Response: ${JSON.stringify(t2.body)}`);
    console.log(`  Result: ${t2pass ? '✅ PASS — On-the-fly deposit creation correctly blocked' : '❌ FAIL — Deposit was created and/or credited!'}\n`);

    // ─── Test 3: Unauthenticated request ──────────────────────
    console.log('TEST 3: Unauthenticated request (no valid initData)');
    const t3 = await post('/api/verify-deposit', {
        tx_ref: 'DEP-123456789-99999-abcd',
        initData: '',
    });
    const t3pass = !t3.body.success;
    console.log(`  Response: ${JSON.stringify(t3.body)}`);
    console.log(`  Result: ${t3pass ? '✅ PASS — Unauthenticated request rejected' : '❌ FAIL — No auth required!'}\n`);

    // ─── Summary ──────────────────────────────────────────────
    const allPass = t1pass && t2pass && t3pass;
    console.log('=== Summary ===');
    console.log(allPass
        ? '✅ ALL TESTS PASSED — Exploit is fully patched'
        : '❌ SOME TESTS FAILED — Review above output'
    );
}

run().catch(err => {
    console.error('Test runner error:', err.message);
    process.exit(1);
});
