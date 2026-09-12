import fetch from 'node-fetch';

const RENDER_API_KEY = 'rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o';
const SERVICE_ID = 'srv-d8kk5d7avr4c739jnob0';

async function checkDeploy() {
    const res = await fetch(`https://api.render.com/v1/services/${SERVICE_ID}/deploys?limit=3`, {
        headers: {
            'Authorization': `Bearer ${RENDER_API_KEY}`,
            'Accept': 'application/json'
        }
    });
    const data = await res.json();
    console.log('Latest Deploys:', data.map(d => ({ id: d.deploy.id, status: d.deploy.status, commit: d.deploy.commit?.id?.substring(0,7), createdAt: d.deploy.createdAt })));
}

checkDeploy().catch(err => console.error(err));
