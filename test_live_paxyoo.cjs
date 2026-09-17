const https = require('https');

const url = 'https://paxyoo.onrender.com';

console.log(`Checking live Paxyoo endpoint: ${url}...`);

https.get(url, (res) => {
  console.log(`HTTP STATUS: ${res.statusCode} ${res.statusMessage}`);
  if (res.statusCode === 200) {
    console.log('SUCCESS: Paxyoo live service is UP and returning HTTP 200 OK!');
  } else {
    console.log(`WARNING: Status code is ${res.statusCode}`);
  }
}).on('error', (err) => {
  console.error(`ERROR fetching Paxyoo live endpoint: ${err.message}`);
});
