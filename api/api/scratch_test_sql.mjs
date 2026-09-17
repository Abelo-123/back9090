import mysql from 'mysql2/promise';

async function testQuery() {
    const pool = mysql.createPool({
        host: 'mysql-257083c1-abatejohannes-ad20.d.aivencloud.com',
        port: 26020,
        user: 'avnadmin',
        password: 'AVNS_D2aSzhI2ObVlQ5HIOw2',
        database: 'defaultdb',
        ssl: { rejectUnauthorized: false }
    });

    try {
        console.log('Testing auth GROUP BY query with single quotes...');
        const [users] = await pool.execute(
            "SELECT tg_id, MAX(first_name) as first_name FROM auth WHERE tg_id IS NOT NULL AND tg_id != '' GROUP BY tg_id"
        );
        console.log('Returned users count:', users.length);
        console.log('Sample user:', users[0]);
    } catch (err) {
        console.error('SQL Query Error:', err);
    } finally {
        await pool.end();
    }
}

testQuery();
