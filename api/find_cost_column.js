import mysql from 'mysql2/promise';

const db = {
    host: 'mysql-257083c1-abatejohannes-ad20.d.aivencloud.com',
    port: 26020,
    user: 'avnadmin',
    password: 'AVNS_D2aSzhI2ObVlQ5HIOw2',
    database: 'defaultdb',
    ssl: { rejectUnauthorized: false }
};

async function findCostColumn() {
    const conn = await mysql.createConnection(db);
    const [rows] = await conn.query("SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = 'defaultdb' AND COLUMN_NAME LIKE '%cost%'");
    console.log("Columns containing 'cost':", rows);
    
    // Also check VIEW definitions
    const [views] = await conn.query("SELECT TABLE_NAME, VIEW_DEFINITION FROM information_schema.VIEWS WHERE TABLE_SCHEMA = 'defaultdb'");
    console.log("Database Views:", views);
    
    await conn.end();
}

findCostColumn().catch(console.error);
