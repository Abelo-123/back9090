import mysql from 'mysql2/promise';

const db = {
    host: 'mysql-257083c1-abatejohannes-ad20.d.aivencloud.com',
    port: 26020,
    user: 'avnadmin',
    password: 'AVNS_D2aSzhI2ObVlQ5HIOw2',
    database: 'defaultdb',
    ssl: { rejectUnauthorized: false }
};

async function rollback() {
    const conn = await mysql.createConnection(db);
    console.log('--- EXECUTING DATABASE ROLLBACK ---');
    const tables = ['auth', 'orders', 'settings'];
    
    for (const table of tables) {
        try {
            const [cols] = await conn.query(`SHOW COLUMNS FROM \`${table}\``);
            const columnNames = cols.map(c => c.Field);
            if (columnNames.includes('bot_id')) {
                await conn.query(`ALTER TABLE \`${table}\` DROP COLUMN \`bot_id\``);
                console.log(`[ROLLBACK OK] Dropped bot_id from ${table}`);
            } else {
                console.log(`[SKIP] ${table} has no bot_id column`);
            }
        } catch (e) {
            console.log(`[ERROR] ${table}: ${e.message}`);
        }
    }
    await conn.end();
    console.log('--- ROLLBACK COMPLETE ---');
}

rollback().catch(console.error);
