import pool from './config/database.js';

async function check() {
  try {
    const [result] = await pool.execute('SHOW CREATE TABLE transactions');
    console.log(result[0]['Create Table']);
  } catch (e) {
    console.error(e);
  }
  process.exit();
}
check();
