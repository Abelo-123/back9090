import https from 'https';

const url = 'https://godofpanel.com/api/v2?key=7aed775ad8b88b50a1706db2f35c5eaf&action=services';

console.log('Testing GodOfPanel API...');
const req = https.get(url, (res) => {
    console.log('HTTP Status:', res.statusCode);
    let body = '';
    res.on('data', d => body += d);
    res.on('end', () => {
        try {
            const json = JSON.parse(body.substring(0, 200));
            if (json.error) {
                console.log('GodOfPanel Error:', json.error);
            } else if (Array.isArray(json)) {
                console.log(`SUCCESS: Received ${json.length} services`);
            } else {
                console.log('Unexpected response:', JSON.stringify(json).substring(0, 200));
            }
        } catch(e) {
            console.log('Response (first 300 chars):', body.substring(0, 300));
        }
        process.exit(0);
    });
});
req.on('error', (e) => {
    console.error('Connection error:', e.message, e.code);
    process.exit(1);
});
req.setTimeout(10000, () => {
    console.error('TIMEOUT - GodOfPanel not reachable within 10s');
    req.destroy();
    process.exit(1);
});
