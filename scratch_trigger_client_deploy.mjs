import fetch from 'node-fetch';

const RENDER_API_KEY = 'rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o';
const CLIENT_FRONT_ID = 'srv-d8u2hq7avr4c73a6ug2g'; // paxyoo

async function triggerDeploy() {
    console.log(`Triggering deploy for paxyoo Client Frontend (${CLIENT_FRONT_ID})...`);
    const res = await fetch(`https://api.render.com/v1/services/${CLIENT_FRONT_ID}/deploys`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${RENDER_API_KEY}`,
            'Accept': 'application/json',
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ clearCache: 'do_not_clear' })
    });
    const data = await res.json();
    console.log('Result:', data.id || data.message || JSON.stringify(data));
    return data.id;
}

triggerDeploy().catch(err => console.error(err));
