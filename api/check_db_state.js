import mysql from 'mysql2/promise';

const db = {
    host: 'mysql-257083c1-abatejohannes-ad20.d.aivencloud.com',
    port: 26020,
    user: 'avnadmin',
    password: 'AVNS_D2aSzhI2ObVlQ5HIOw2',
    database: 'defaultdb',
    ssl: { rejectUnauthorized: false }
};

async function checkSchema() {
    const conn = await mysql.createConnection(db);
    console.log('--- READ ONLY DB SCHEMA AUDIT ---');
    const tables = ['auth', 'orders', 'products', 'categories', 'users', 'bot_settings', 'settings'];
    
    for (const table of tables) {
        try {
            const [cols] = await conn.query(`SHOW COLUMNS FROM \`${table}\``);
            const columnNames = cols.map(c => c.Field);
            const hasBotId = columnNames.includes('bot_id');
            console.log(`Table '${table}': bot_id present = ${hasBotId}`);
        } catch (e) {
            console.log(`Table '${table}': ${e.message}`);
        }
    }
    await conn.end();
}

checkSchema().catch(console.error);
