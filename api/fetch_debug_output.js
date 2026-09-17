import fetch from 'node-fetch';

async function testApiRoute() {
    const res = await fetch('https://padmin121-1.onrender.com/api/index.php?route=/debug/orders-status');
    const text = await res.text();
    console.log("STATUS:", res.status);
    console.log("RESPONSE:", text);
}

testApiRoute();
