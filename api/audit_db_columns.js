import mysql from 'mysql2/promise';

const db = {
    host: 'mysql-257083c1-abatejohannes-ad20.d.aivencloud.com',
    port: 26020,
    user: 'avnadmin',
    password: 'AVNS_D2aSzhI2ObVlQ5HIOw2',
    database: 'defaultdb',
    ssl: { rejectUnauthorized: false }
};

async function auditColumns() {
    const conn = await mysql.createConnection(db);
    const [tables] = await conn.query("SHOW TABLES");
    const tableNames = tables.map(t => Object.values(t)[0]);
    console.log("Existing tables in DB:", tableNames);
    
    for (const table of tableNames) {
        const [cols] = await conn.query(`SHOW COLUMNS FROM \`${table}\``);
        console.log(`\nTable '${table}':`);
        console.log(cols.map(c => c.Field).join(', '));
    }
    await conn.end();
}

auditColumns().catch(console.error);
