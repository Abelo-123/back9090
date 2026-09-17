import fs from 'fs';
import path from 'path';

const sourceFile = 'd:\\next\\apps\\mini-app-admin\\server\\server\\server\\server\\routes\\admin.js';
const targetFile = 'd:\\next\\apps\\mini-app-admin\\server\\routes\\admin.js';

let content = fs.readFileSync(sourceFile, 'utf8');

// Update router.get('/settings') to be bot-scoped with 2-step fallback
const oldSettingsGet = `router.get('/settings', async (req, res) => {
    try {
        const [rows] = await pool.execute('SELECT setting_key, setting_value FROM settings');
        const settings = {};
        rows.forEach(r => { settings[r.setting_key] = r.setting_value; });

        return res.json({
            rate_multiplier: settings.rate_multiplier || '55',
            min_rate_multiplier: settings.min_rate_multiplier || settings.rate_multiplier || '55',
            discount_percent: settings.discount_percent || '0',
            holiday_name: settings.holiday_name || '',
            maintenance_mode: settings.maintenance_mode || '0',
            user_can_order: settings.user_can_order || '1',
            marquee_text: settings.marquee_text || '',
            top_services_ids: settings.top_services_ids || '',
        });
    } catch (err) {
        console.error('[admin/settings]', err);
        return res.status(500).json({ error: 'Failed to load settings' });
    }
});`;

const newSettingsGet = `router.get('/settings', async (req, res) => {
    try {
        const botId = process.env.BOT_ID || (process.env.BOT_TOKEN ? process.env.BOT_TOKEN.split(':')[0] : '8958935808');

        // First try to get settings scoped to this bot
        const [rows] = await pool.execute(
            'SELECT setting_key, setting_value FROM settings WHERE bot_id = ?',
            [botId]
        );

        let settingsRows = rows;

        // If no rows found for this bot, fallback to any rows in the table
        if (rows.length === 0) {
            const [fallbackRows] = await pool.execute('SELECT setting_key, setting_value FROM settings LIMIT 50');
            settingsRows = fallbackRows;
        }

        const settings = {};
        settingsRows.forEach(r => { settings[r.setting_key] = r.setting_value; });

        return res.json({
            rate_multiplier: settings.rate_multiplier || '55',
            min_rate_multiplier: settings.min_rate_multiplier || settings.rate_multiplier || '55',
            discount_percent: settings.discount_percent || '0',
            holiday_name: settings.holiday_name || '',
            maintenance_mode: settings.maintenance_mode || '0',
            user_can_order: settings.user_can_order || '1',
            marquee_text: settings.marquee_text || '',
            top_services_ids: settings.top_services_ids || '',
        });
    } catch (err) {
        console.error('[admin/settings GET]', err);
        return res.status(500).json({ error: 'Failed to load settings', details: err.message });
    }
});`;

content = content.replace(oldSettingsGet, newSettingsGet);

// Update router.post('/settings') to include bot_id
const oldSettingsPost = `router.post('/settings', async (req, res) => {
    try {
        const { key, value } = req.body;
        if (!key) return res.status(400).json({ error: 'key is required' });

        // Upsert: INSERT ... ON DUPLICATE KEY UPDATE
        await pool.execute(
            'INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = ?',
            [key, value, value]
        );

        return res.json({ success: true });
    } catch (err) {
        console.error('[admin/settings]', err);
        return res.status(500).json({ error: 'Failed to update setting' });
    }
});`;

const newSettingsPost = `router.post('/settings', async (req, res) => {
    try {
        const { key, value } = req.body;
        if (!key) return res.status(400).json({ error: 'key is required' });

        const botId = process.env.BOT_ID || (process.env.BOT_TOKEN ? process.env.BOT_TOKEN.split(':')[0] : '8958935808');

        // Upsert: INSERT ... ON DUPLICATE KEY UPDATE with bot_id
        await pool.execute(
            'INSERT INTO settings (setting_key, bot_id, setting_value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE setting_value = ?',
            [key, botId, value, value]
        );

        return res.json({ success: true });
    } catch (err) {
        console.error('[admin/settings]', err);
        return res.status(500).json({ error: 'Failed to update setting', details: err.message });
    }
});`;

content = content.replace(oldSettingsPost, newSettingsPost);

fs.writeFileSync(targetFile, content, 'utf8');
console.log(`Successfully updated ${targetFile} with complete admin routes! File length: ${content.length} chars.`);
