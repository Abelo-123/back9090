import mysql from 'mysql2/promise';

const db = {
    host: 'mysql-257083c1-abatejohannes-ad20.d.aivencloud.com',
    port: 26020,
    user: 'avnadmin',
    password: 'AVNS_D2aSzhI2ObVlQ5HIOw2',
    database: 'defaultdb',
    ssl: { rejectUnauthorized: false }
};

async function checkTriggers() {
    const conn = await mysql.createConnection(db);
    const [triggers] = await conn.query("SHOW TRIGGERS");
    console.log("Database Triggers:", triggers);
    await conn.end();
}

checkTriggers().catch(console.error);
