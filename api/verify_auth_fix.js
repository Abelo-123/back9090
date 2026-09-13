import fetch from 'node-fetch';

async function verifyAuthFix() {
    console.log('--- TESTING LIVE AUTHENTICATION FALLBACK ---');
    const mockInitData = 'user=' + encodeURIComponent(JSON.stringify({ id: 5928771903, first_name: 'Abel', username: 'sonthefather' })) + '&auth_date=1725430000&hash=mockhash';

    const routes = [
        { name: '/orders/list with initData', url: 'https://padmin121-1.onrender.com/orders/list', body: { initData: mockInitData } },
        { name: '/orders/list with user_id', url: 'https://padmin121-1.onrender.com/orders/list', body: { user_id: '5928771903' } },
        { name: '/orders/place with initData', url: 'https://padmin121-1.onrender.com/orders/place', body: { initData: mockInitData, service: 7820, link: 'https://test.com', quantity: 100 } },
        { name: '/orders/status with user_id', url: 'https://padmin121-1.onrender.com/orders/status', body: { user_id: '5928771903' } }
    ];

    for (const r of routes) {
        try {
            const res = await fetch(r.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(r.body)
            });
            const text = await res.text();
            console.log(`[${r.name}] Status: ${res.status}`);
            console.log(`Response: ${text.substring(0, 300)}\n`);
        } catch (e) {
            console.log(`[${r.name}] Error: ${e.message}\n`);
        }
    }
}

verifyAuthFix();
