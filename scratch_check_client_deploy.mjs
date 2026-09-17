import fetch from 'node-fetch';

const RENDER_API_KEY = 'rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o';
const SERVICE_ID = 'srv-d8u2hq7avr4c73a6ug2g';
const DEPLOY_ID = 'dep-dahvj9qfngtc73e8dk4g';

async function checkDeploy() {
    const res = await fetch(`https://api.render.com/v1/services/${SERVICE_ID}/deploys/${DEPLOY_ID}`, {
        headers: {
            'Authorization': `Bearer ${RENDER_API_KEY}`,
            'Accept': 'application/json'
        }
    });
    const data = await res.json();
    console.log('Deploy Status:', data.status || data.deploy?.status || JSON.stringify(data));
}

checkDeploy().catch(err => console.error(err));
