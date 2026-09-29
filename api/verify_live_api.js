const testEndpoints = async () => {
    const urls = [
        'https://back9090-adyx.onrender.com/list',
        'https://back9090-adyx.onrender.com/orders/list',
        'https://back9090-adyx.onrender.com/status',
        'https://back9090-adyx.onrender.com/orders/status',
        'https://padmin121-1.onrender.com/api/list',
        'https://padmin121-1.onrender.com/api/orders/list',
        'https://padmin121-1.onrender.com/api/status',
        'https://padmin121-1.onrender.com/api/orders/status'
    ];

    const payload = JSON.stringify({ user_id: '5928771903' });

    console.log('Testing live Render endpoints...\n');

    for (const url of urls) {
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: payload
            });
            const text = await res.text();
            console.log(`[${res.status}] ${url}`);
            try {
                const json = JSON.parse(text);
                console.log('    Response JSON:', JSON.stringify(json).slice(0, 120));
            } catch (e) {
                console.log('    Raw Text:', text.slice(0, 120));
            }
        } catch (err) {
            console.error(`[ERR] ${url}:`, err.message);
        }
        console.log('---');
    }
};

testEndpoints();
