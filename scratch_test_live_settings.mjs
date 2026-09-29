import fetch from 'node-fetch';

async function testLiveSettings() {
    console.log('Testing GET https://back9090-adyx.onrender.com/app/settings...');
    const res = await fetch('https://back9090-adyx.onrender.com/app/settings');
    console.log('HTTP Status:', res.status);
    const text = await res.text();
    console.log('Raw text:', text);
}

testLiveSettings().catch(err => console.error(err));
