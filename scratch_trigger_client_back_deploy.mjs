import fetch from 'node-fetch';

const RENDER_API_KEY = 'rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o';
const CLIENT_BACK_ID = 'srv-d8kk5d7avr4c739jnob0'; // back9090-1

async function triggerDeploy() {
    console.log(`Triggering deploy with clearCache for back9090-1 (${CLIENT_BACK_ID})...`);
    const res = await fetch(`https://api.render.com/v1/services/${CLIENT_BACK_ID}/deploys`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${RENDER_API_KEY}`,
            'Accept': 'application/json',
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ clearCache: 'clear' })
    });
    const data = await res.json();
    console.log('Result:', data.id || data.message || JSON.stringify(data));
    return data.id;
}

triggerDeploy().catch(err => console.error(err));
