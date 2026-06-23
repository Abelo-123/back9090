import mysql from 'mysql2/promise';
import 'dotenv/config';

async function run() {
    const pool = mysql.createPool({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASS || '',
        database: process.env.DB_NAME || 'test',
        port: parseInt(process.env.DB_PORT || '3306', 10),
    });

    try {
        const conn = await pool.getConnection();
        console.log('Connected to database.');

        // List existing users
        const [users] = await conn.execute('SELECT tg_id, username, first_name, referral_code, referred_by FROM auth');
        
        if (users.length === 0) {
            console.log('No users found in database.');
            conn.release();
            await pool.end();
            return;
        }

        console.log('\n--- Current Registered Users ---');
        users.forEach(u => {
            console.log(`ID: ${u.tg_id} | Username: @${u.username || 'N/A'} | Name: ${u.first_name || 'N/A'} | Ref Code: ${u.referral_code} | Referred By: ${u.referred_by || 'None'}`);
        });
        console.log('--------------------------------\n');

        // Check if command line arguments are provided
        const args = process.argv.slice(2);
        if (args.length > 0) {
            const targets = args;
            console.log(`Attempting to delete users with IDs: ${targets.join(', ')}`);
            for (const tgId of targets) {
                // Delete user from auth
                await conn.execute('DELETE FROM auth WHERE tg_id = ?', [tgId]);
                // Clear transactions for the user
                await conn.execute('DELETE FROM transactions WHERE user_id = ?', [tgId]);
                // Clear alerts
                await conn.execute('DELETE FROM alerts WHERE user_id = ?', [tgId]);
                console.log(`Deleted user ${tgId} and their associated transactions/alerts.`);
            }
        } else {
            console.log('To delete users, run the script and pass the Telegram IDs as arguments. For example:');
            console.log('  node scratch/delete_test_users.js 123456789 987654321');
        }

        conn.release();
    } catch (e) {
        console.error('Error:', e.message);
    } finally {
        await pool.end();
    }
}

run();
