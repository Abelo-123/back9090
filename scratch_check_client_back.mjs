import fetch from 'node-fetch';

const RENDER_API_KEY = 'rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o';
const CLIENT_BACK_ID = 'srv-d8kk5d7avr4c739jnob0'; // back9090-1

async function checkClientBack() {
    const res = await fetch(`https://api.render.com/v1/services/${CLIENT_BACK_ID}`, {
        headers: {
            'Authorization': `Bearer ${RENDER_API_KEY}`,
            'Accept': 'application/json'
        }
    });
    const data = await res.json();
    console.log('Client Back details:', JSON.stringify(data, null, 2));
}

checkClientBack().catch(err => console.error(err));
