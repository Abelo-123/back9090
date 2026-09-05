import mysql from 'mysql2/promise';

async function checkSchema() {
    const pool = mysql.createPool({
        host: 'mysql-257083c1-abatejohannes-ad20.d.aivencloud.com',
        port: 26020,
        user: 'avnadmin',
        password: 'AVNS_D2aSzhI2ObVlQ5HIOw2',
        database: 'defaultdb',
        ssl: { rejectUnauthorized: false }
    });

    try {
        console.log('=== broadcasts columns ===');
        const [cols1] = await pool.execute('SHOW COLUMNS FROM broadcasts');
        console.log(cols1.map(c => c.Field));

        console.log('\n=== broadcast_messages columns ===');
        const [cols2] = await pool.execute('SHOW COLUMNS FROM broadcast_messages');
        console.log(cols2.map(c => c.Field));
    } catch (err) {
        console.error('Error:', err.message);
    } finally {
        await pool.end();
    }
}

checkSchema();
