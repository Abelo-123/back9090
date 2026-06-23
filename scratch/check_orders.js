import mysql from 'mysql2/promise';
import fetch from 'node-fetch';

const dbConfig = {
    host: 'mysql-257083c1-abatejohannes-ad20.d.aivencloud.com',
    port: 26020,
    user: 'avnadmin',
    password: process.env.DB_PASSWORD || '',
    database: 'defaultdb',
    ssl: { rejectUnauthorized: false }
};

const GOP_API_KEY = process.env.GOP_API_KEY || '';

async function checkOrders() {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        console.log('Connected to MySQL Database.');

        // 1. Fetch pending/in_progress/processing orders
        const [orders] = await connection.execute(
            "SELECT id, user_id, api_order_id, status FROM orders WHERE status IN ('pending', 'in_progress', 'processing')"
        );

        console.log(`Found ${orders.length} active orders in DB:`);
        console.log(orders);

        if (orders.length === 0) {
            console.log('No pending orders to check.');
            return;
        }

        // 2. Query GodOfPanel for each order
        const reqOrderIds = orders.map(o => o.api_order_id).filter(id => id).join(',');
        if (!reqOrderIds) {
            console.log('No valid api_order_id found in active orders.');
            return;
        }

        console.log(`Querying GodOfPanel for order IDs: ${reqOrderIds}`);
        
        // GOP API status call is typically a POST (or GET) with parameters:
        // key, action=status, orders
        const params = new URLSearchParams({
            key: GOP_API_KEY,
            action: 'status',
            orders: reqOrderIds
        });

        const res = await fetch('https://godofpanel.com/api/v2', {
            method: 'POST',
            body: params
        });

        const statusMap = await res.json();
        console.log('GodOfPanel API Response:', JSON.stringify(statusMap, null, 2));

        // Let's see if we would update
        for (const order of orders) {
            const providerStatus = statusMap[order.api_order_id];
            if (providerStatus) {
                console.log(`Order ID ${order.id} (Provider ID: ${order.api_order_id}) status on GOP is: "${providerStatus.status}"`);
                const newStatus = providerStatus.status.toLowerCase();
                
                // Let's do the update in the DB to sync it!
                console.log(`Updating DB status for Order ${order.id} to: ${newStatus}`);
                await connection.execute(
                    'UPDATE orders SET status = ?, start_count = ?, remains = ? WHERE id = ?',
                    [newStatus, providerStatus.start_count || 0, providerStatus.remains || 0, order.id]
                );
            } else {
                console.log(`No status returned for Order ID ${order.id} (Provider ID: ${order.api_order_id})`);
            }
        }

        console.log('Finished sync check.');
    } catch (err) {
        console.error('Error during check:', err);
    } finally {
        if (connection) await connection.end();
    }
}

checkOrders();
