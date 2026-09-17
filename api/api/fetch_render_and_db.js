import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const RENDER_API_KEY = 'rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o';

// Exact 5 target services specified by user
const EXACT_TARGET_SERVICES = [
    { label: 'HIS CLIENT client', serviceName: 'paxyoo', serviceId: 'srv-d8u2hq7avr4c73a6ug2g', url: 'https://paxyoo.onrender.com', localFolder: 'D:\\next\\apps\\mini-app' },
    { label: 'HIS CLIENT server', serviceName: 'back9090-1', serviceId: 'srv-d8kk5d7avr4c739jnob0', url: 'https://back9090-1.onrender.com', localFolder: 'D:\\next\\apps\\mini-app\\api' },
    { label: 'HIS ADMIN CLIENT', serviceName: 'mini-app-admin', serviceId: 'srv-d8u5550js32c739c3qmg', url: 'https://mini-app-admin.onrender.com', localFolder: 'D:\\next\\apps\\mini-app-admin' },
    { label: 'HIS ADMIN SERVER', serviceName: 'padmin121-1', serviceId: 'srv-da62fmmk1f9s738qt07g', url: 'https://padmin121-1.onrender.com', localFolder: 'D:\\next\\apps\\mini-app-admin\\server' },
    { label: 'ITS BOT', serviceName: 'pax_bot121', serviceId: 'srv-d8p7gl37uimc739tc680', url: 'https://pax-bot121.onrender.com', localFolder: 'D:\\next\\paxyo_bot' }
];

function curlGet(url) {
    const cmd = `curl.exe -s -H "Authorization: Bearer ${RENDER_API_KEY}" -H "Accept: application/json" "${url}"`;
    const stdout = execSync(cmd, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
    return JSON.parse(stdout);
}

function fetchExactTargetRenderServices() {
    console.log('Fetching environment variables for exact 5 target services...');
    
    const matchedServices = [];

    for (const target of EXACT_TARGET_SERVICES) {
        console.log(`🎯 Fetching live env vars & deploy info for [${target.label}] ${target.serviceName} (${target.serviceId})...`);
        
        let envVars = [];
        let serviceInfo = null;
        let latestDeploy = null;

        try {
            const envData = curlGet(`https://api.render.com/v1/services/${target.serviceId}/env-vars?limit=100`);
            envVars = envData.map(e => e.envVar || e);
        } catch (e) {
            console.error(`Failed to fetch env vars for ${target.serviceName}: ${e.message}`);
        }

        try {
            serviceInfo = curlGet(`https://api.render.com/v1/services/${target.serviceId}`);
        } catch (e) {
            console.error(`Failed to fetch service info for ${target.serviceName}: ${e.message}`);
        }

        try {
            const deploys = curlGet(`https://api.render.com/v1/services/${target.serviceId}/deploys?limit=1`);
            if (deploys && deploys.length > 0) {
                latestDeploy = deploys[0].deploy;
            }
        } catch (e) {
            console.error(`Failed to fetch deploy info for ${target.serviceName}: ${e.message}`);
        }

        matchedServices.push({
            archLabel: target.label,
            localFolder: target.localFolder,
            id: target.serviceId,
            name: target.serviceName,
            type: target.serviceName.includes('admin') && !target.serviceName.includes('server') ? 'static_site' : 'web_service',
            url: target.url,
            branch: serviceInfo?.branch || 'N/A',
            autoDeploy: serviceInfo?.autoDeploy || 'N/A',
            latestDeploy: latestDeploy ? {
                id: latestDeploy.id,
                status: latestDeploy.status,
                commitId: latestDeploy.commit?.id,
                commitMsg: latestDeploy.commit?.message,
                createdAt: latestDeploy.createdAt
            } : null,
            envVars
        });
    }

    console.log(`\nSuccessfully fetched exact ${matchedServices.length} target services.`);
    return matchedServices;
}

function auditEnvironmentSync(targetServices) {
    console.log('\nRunning Cross-Service Environment Sync Audit...');
    const auditResults = [];
    const keyMap = {};

    const criticalKeys = ['DB_HOST', 'DB_NAME', 'DB_USER', 'BOT_TOKEN', 'CHAPA_SECRET_KEY', 'GODOFPANEL_API_KEY'];

    for (const key of criticalKeys) {
        keyMap[key] = [];
        for (const s of targetServices) {
            const found = s.envVars.find(e => e.key === key);
            if (found) {
                keyMap[key].push({
                    service: s.name,
                    label: s.archLabel,
                    value: found.value
                });
            }
        }
    }

    for (const key of criticalKeys) {
        const entries = keyMap[key];
        if (entries.length === 0) continue;

        const uniqueValues = Array.from(new Set(entries.map(e => e.value)));
        const isSynced = uniqueValues.length === 1;

        auditResults.push({
            key,
            isSynced,
            uniqueCount: uniqueValues.length,
            entries
        });
    }

    return auditResults;
}

// Deep static code scanner for local codebase folders
function scanCodebaseForDatabaseAndEnvUsage(tablesList) {
    console.log('\nScanning local codebases across 5 target services...');
    
    const codebaseScanResults = [];

    function getAllFiles(dirPath, arrayOfFiles = []) {
        if (!fs.existsSync(dirPath)) return arrayOfFiles;
        const files = fs.readdirSync(dirPath);

        files.forEach((file) => {
            const fullPath = path.join(dirPath, file);
            if (file === 'node_modules' || file === '.git' || file === 'dist' || file === 'build' || file === 'tmp') {
                return;
            }
            if (fs.statSync(fullPath).isDirectory()) {
                arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
            } else {
                const ext = path.extname(file).toLowerCase();
                if (['.js', '.ts', '.tsx', '.jsx', '.php', '.sql', '.json', '.html'].includes(ext)) {
                    arrayOfFiles.push(fullPath);
                }
            }
        });

        return arrayOfFiles;
    }

    for (const target of EXACT_TARGET_SERVICES) {
        const folder = target.localFolder;
        const files = getAllFiles(folder);
        
        const tableReferences = {};
        const envVarUsages = new Set();
        let totalFilesScanned = files.length;
        let hardcodedSecretsFound = [];

        tablesList.forEach(t => tableReferences[t] = []);

        files.forEach(filePath => {
            try {
                const content = fs.readFileSync(filePath, 'utf-8');
                const relativePath = path.relative(folder, filePath);

                // Scan table occurrences
                tablesList.forEach(t => {
                    const regex = new RegExp(`\\b${t}\\b`, 'gi');
                    if (regex.test(content)) {
                        tableReferences[t].push(relativePath);
                    }
                });

                // Scan env usages
                const envRegexNode = /process\.env\.([A_Z0-9_]+)/g;
                const envRegexVite = /import\.meta\.env\.([A_Z0-9_]+)/g;
                const envRegexPhp = /(?:getenv\(['"]|getEnvVar\(['"]|\$_ENV\(['"]|\$_SERVER\(['"])([A_Z0-9_]+)/g;

                let match;
                while ((match = envRegexNode.exec(content)) !== null) envVarUsages.add(match[1]);
                while ((match = envRegexVite.exec(content)) !== null) envVarUsages.add(match[1]);
                while ((match = envRegexPhp.exec(content)) !== null) envVarUsages.add(match[1]);

                // Scan potential hardcoded secrets
                if (/(?:bot_token|secret_key|api_key)\s*[:=]\s*['"][a-zA-Z0-9_-]{20,}['"]/i.test(content) && !filePath.includes('fetch_render_and_db.js')) {
                    hardcodedSecretsFound.push(relativePath);
                }

            } catch (e) {
                // Ignore unreadable files
            }
        });

        codebaseScanResults.push({
            archLabel: target.label,
            serviceName: target.serviceName,
            folder,
            totalFilesScanned,
            tableReferences,
            envVarUsages: Array.from(envVarUsages),
            hardcodedSecretsFound
        });
    }

    return codebaseScanResults;
}

// Analytical Database Business Intelligence Queries
async function runBusinessIntelligenceQueries(connection) {
    console.log('\nExecuting Live Business Intelligence Analytics...');
    const biResults = {};

    try {
        // User metrics
        const [userSummary] = await connection.query(
            `SELECT COUNT(*) as total_users, ` +
            `SUM(balance) as total_balance, ` +
            `SUM(total_spent) as total_spent, ` +
            `SUM(CASE WHEN is_blocked = 1 THEN 1 ELSE 0 END) as blocked_users ` +
            `FROM auth`
        );
        biResults.userSummary = userSummary[0];

        // Deposits metrics
        const [depositSummary] = await connection.query(
            `SELECT status, COUNT(*) as count, SUM(amount) as total_amount FROM deposits GROUP BY status`
        );
        biResults.depositSummary = depositSummary;

        // Orders metrics
        const [orderSummary] = await connection.query(
            `SELECT status, COUNT(*) as count, SUM(charge) as total_charge, SUM(reseller_cost) as total_reseller_cost FROM orders GROUP BY status`
        );
        biResults.orderSummary = orderSummary;

        // Breakdown by bot_id
        const [botBreakdown] = await connection.query(
            `SELECT bot_id, COUNT(*) as user_count, SUM(balance) as total_balance FROM auth GROUP BY bot_id`
        );
        biResults.botBreakdown = botBreakdown;

    } catch (e) {
        console.error('Business intelligence query failed:', e.message);
    }

    return biResults;
}

async function runSuspicionInvestigation(connection) {
    console.log('\n🔍 Running High Suspicion & Investigation Engine...');
    const report = {};

    try {
        // ============================================================
        // 1. FINANCIAL FRAUD: Large pending deposits older than 24 hours
        // ============================================================
        const [stuckDeposits] = await connection.query(
            `SELECT user_id, bot_id, amount, tx_ref, status, created_at,
             TIMESTAMPDIFF(HOUR, created_at, NOW()) as hours_pending
             FROM deposits
             WHERE status = 'pending'
             AND created_at < DATE_SUB(NOW(), INTERVAL 24 HOUR)
             ORDER BY amount DESC LIMIT 20`
        );
        report.stuckDeposits = stuckDeposits;

        // ============================================================
        // 2. FINANCIAL FRAUD: Abnormally high user wallet balances (> 5000 ETB)
        // ============================================================
        const [highBalanceUsers] = await connection.query(
            `SELECT tg_id, bot_id, username, first_name, balance, total_spent,
             created_at, last_deposit, last_order, is_blocked
             FROM auth WHERE balance > 5000
             ORDER BY balance DESC LIMIT 20`
        );
        report.highBalanceUsers = highBalanceUsers;

        // ============================================================
        // 3. FRAUD: Users with high balance but ZERO spending (never ordered)
        // ============================================================
        const [highBalanceNoSpend] = await connection.query(
            `SELECT a.tg_id, a.bot_id, a.username, a.balance, a.total_spent,
             COUNT(o.id) as order_count
             FROM auth a
             LEFT JOIN orders o ON a.tg_id = o.user_id AND a.bot_id = o.bot_id
             WHERE a.balance > 1000
             GROUP BY a.tg_id, a.bot_id
             HAVING order_count = 0
             ORDER BY a.balance DESC LIMIT 20`
        );
        report.highBalanceNoSpend = highBalanceNoSpend;

        // ============================================================
        // 4. DEPOSIT FRAUD: Multiple successful deposits from same user in < 1 hour
        // ============================================================
        const [rapidDepositors] = await connection.query(
            `SELECT user_id, bot_id, COUNT(*) as deposit_count,
             SUM(amount) as total_deposited, MIN(created_at) as first_at, MAX(created_at) as last_at
             FROM deposits
             WHERE status IN ('success', 'completed')
             GROUP BY user_id, bot_id
             HAVING deposit_count >= 3
             AND TIMESTAMPDIFF(MINUTE, MIN(created_at), MAX(created_at)) < 60
             ORDER BY deposit_count DESC LIMIT 10`
        );
        report.rapidDepositors = rapidDepositors;

        // ============================================================
        // 5. ORDER MANIPULATION: Orders stuck 'in_progress' for more than 12 hours
        // ============================================================
        const [stuckOrders] = await connection.query(
            `SELECT id, user_id, bot_id, service_name, quantity, charge, reseller_cost, status,
             created_at, TIMESTAMPDIFF(HOUR, created_at, NOW()) as hours_stuck
             FROM orders
             WHERE status IN ('in_progress', 'in progress', 'processing')
             AND created_at < DATE_SUB(NOW(), INTERVAL 12 HOUR)
             ORDER BY hours_stuck DESC LIMIT 20`
        );
        report.stuckOrders = stuckOrders;

        // ============================================================
        // 6. MARGIN INVESTIGATION: Orders where charge is suspiciously lower than reseller cost (loss orders)
        // ============================================================
        const [lossOrders] = await connection.query(
            `SELECT id, user_id, bot_id, service_name, quantity, charge, reseller_cost,
             (reseller_cost - charge) as loss_amount, status, created_at
             FROM orders
             WHERE reseller_cost > charge AND reseller_cost > 0 AND charge > 0
             ORDER BY loss_amount DESC LIMIT 15`
        );
        report.lossOrders = lossOrders;

        // ============================================================
        // 7. REFERRAL ABUSE: Users with referral chains pointing to themselves or circular
        // ============================================================
        const [suspiciousReferrals] = await connection.query(
            `SELECT tg_id, bot_id, username, referral_code, referred_by, balance,
             created_at
             FROM auth
             WHERE referred_by IS NOT NULL
             AND referred_by = tg_id
             LIMIT 10`
        );
        report.selfReferrals = suspiciousReferrals;

        // ============================================================
        // 8. ACCOUNT ANOMALY: Accounts created with non-Telegram auth providers
        // ============================================================
        const [nonTelegramAccounts] = await connection.query(
            `SELECT tg_id, bot_id, username, auth_provider, email, google_id,
             balance, created_at
             FROM auth
             WHERE auth_provider != 'telegram' OR auth_provider IS NULL
             ORDER BY balance DESC LIMIT 20`
        );
        report.nonTelegramAccounts = nonTelegramAccounts;

        // ============================================================
        // 9. DUPLICATE DETECTION: Multiple auth records sharing the same phone number
        // ============================================================
        const [duplicatePhones] = await connection.query(
            `SELECT phone_number, COUNT(*) as account_count,
             GROUP_CONCAT(tg_id SEPARATOR ', ') as tg_ids,
             GROUP_CONCAT(username SEPARATOR ', ') as usernames
             FROM auth
             WHERE phone_number IS NOT NULL AND phone_number != ''
             GROUP BY phone_number
             HAVING account_count > 1
             ORDER BY account_count DESC LIMIT 10`
        );
        report.duplicatePhones = duplicatePhones;

        // ============================================================
        // 10. DEPOSIT vs BALANCE RECONCILIATION: Users whose balance > total successful deposits
        // (possible manual balance manipulation / admin credit abuse)
        // ============================================================
        const [balanceMismatch] = await connection.query(
            `SELECT a.tg_id, a.bot_id, a.username, a.balance as wallet_balance,
             COALESCE(SUM(d.amount), 0) as total_deposited,
             (a.balance - COALESCE(SUM(d.amount), 0)) as excess_balance
             FROM auth a
             LEFT JOIN deposits d ON a.tg_id = d.user_id AND d.status IN ('success','completed')
             GROUP BY a.tg_id, a.bot_id
             HAVING excess_balance > 500
             ORDER BY excess_balance DESC LIMIT 15`
        );
        report.balanceMismatch = balanceMismatch;

        // ============================================================
        // 11. BLOCKED USERS WITH ACTIVE ORDERS
        // ============================================================
        const [blockedWithOrders] = await connection.query(
            `SELECT a.tg_id, a.bot_id, a.username, a.is_blocked, a.balance,
             COUNT(o.id) as active_orders
             FROM auth a
             INNER JOIN orders o ON a.tg_id = o.user_id
             WHERE a.is_blocked = 1
             AND o.status IN ('pending', 'in_progress', 'in progress', 'processing')
             GROUP BY a.tg_id, a.bot_id
             HAVING active_orders > 0 LIMIT 10`
        );
        report.blockedWithOrders = blockedWithOrders;

        // ============================================================
        // 12. FAILED DEPOSIT PATTERNS: Users with > 5 failed deposits (possible fraud attempts)
        // ============================================================
        const [highFailedDepositors] = await connection.query(
            `SELECT user_id, bot_id, COUNT(*) as failed_count,
             SUM(amount) as total_attempted
             FROM deposits WHERE status = 'failed'
             GROUP BY user_id, bot_id
             HAVING failed_count >= 5
             ORDER BY failed_count DESC LIMIT 15`
        );
        report.highFailedDepositors = highFailedDepositors;

    } catch (e) {
        console.error('Suspicion investigation query failed:', e.message);
    }

    return report;
}

async function inspectDatabase(dbConfig) {
    console.log('\nConnecting to MySQL Database...');
    console.log(`Host: ${dbConfig.host}:${dbConfig.port}, User: ${dbConfig.user}, DB: ${dbConfig.database}`);
    
    const connection = await mysql.createConnection({
        host: dbConfig.host,
        port: dbConfig.port,
        user: dbConfig.user,
        password: dbConfig.password,
        database: dbConfig.database,
        ssl: { rejectUnauthorized: false }
    });

    console.log('✅ Connected to Aiven MySQL successfully!');

    const [tables] = await connection.query('SHOW TABLES');
    const tableOverviews = [];
    const indexAudits = [];
    const orphanIntegrityAudits = [];

    const tablesList = tables.map(r => Object.values(r)[0]);

    for (const tableName of tablesList) {
        // Count
        const [countResult] = await connection.query(`SELECT COUNT(*) as count FROM \`${tableName}\``);
        const rowCount = countResult[0].count;

        // Describe / Columns
        const [columns] = await connection.query(`DESCRIBE \`${tableName}\``);

        // Create Table statement for full schema
        const [createTableResult] = await connection.query(`SHOW CREATE TABLE \`${tableName}\``);
        const createTableSql = createTableResult[0]['Create Table'];

        // Show Indexes
        const [indexes] = await connection.query(`SHOW INDEX FROM \`${tableName}\``);

        tableOverviews.push({
            tableName,
            rowCount,
            columns,
            createTableSql
        });

        // Audit Index coverage for critical query columns
        const indexedCols = new Set(indexes.map(i => i.Column_name));
        const columnNames = columns.map(c => c.Field);
        const targetQueryCols = ['user_id', 'bot_id', 'tg_id', 'tx_ref', 'status', 'created_at'];

        const missingIndexes = targetQueryCols.filter(col => columnNames.includes(col) && !indexedCols.has(col));

        indexAudits.push({
            tableName,
            rowCount,
            totalIndexes: indexes.length,
            indexedColumns: Array.from(indexedCols),
            missingRecommendedIndexes: missingIndexes
        });
    }

    // Check integrity / Orphan records
    const integrityChecks = [
        { table: 'orders', fkCol: 'user_id', refTable: 'auth', refCol: 'tg_id' },
        { table: 'deposits', fkCol: 'user_id', refTable: 'auth', refCol: 'tg_id' },
        { table: 'alerts', fkCol: 'user_id', refTable: 'auth', refCol: 'tg_id' },
        { table: 'chat_messages', fkCol: 'user_id', refTable: 'auth', refCol: 'tg_id' }
    ];

    for (const check of integrityChecks) {
        try {
            const [orphanRes] = await connection.query(
                `SELECT COUNT(*) as orphan_count FROM \`${check.table}\` t ` +
                `LEFT JOIN \`${check.refTable}\` r ON t.\`${check.fkCol}\` = r.\`${check.refCol}\` ` +
                `WHERE r.\`${check.refCol}\` IS NULL AND t.\`${check.fkCol}\` IS NOT NULL AND t.\`${check.fkCol}\` != ''`
            );
            orphanIntegrityAudits.push({
                table: check.table,
                fkCol: check.fkCol,
                refTable: check.refTable,
                orphanCount: orphanRes[0].orphan_count
            });
        } catch (e) {
            console.error(`Orphan check failed for ${check.table}:`, e.message);
        }
    }

    // Run business intelligence analytics
    const biResults = await runBusinessIntelligenceQueries(connection);

    // Run suspicion & fraud investigation
    const suspicionReport = await runSuspicionInvestigation(connection);

    await connection.end();
    return { tablesList, tableOverviews, indexAudits, orphanIntegrityAudits, biResults, suspicionReport };
}

async function main() {
    try {
        const targetServices = fetchExactTargetRenderServices();

        // Perform Cross-Service Environment Sync Audit
        const envSyncAudit = auditEnvironmentSync(targetServices);

        // Active production database settings for Aiven Cloud from Render
        let dbHost = 'mysql-257083c1-abatejohannes-ad20.d.aivencloud.com';
        let dbPort = 26020;
        let dbUser = 'avnadmin';
        let dbPass = 'AVNS_D2aSzhI2ObVlQ5HIOw2';
        let dbName = 'defaultdb';

        // Extract dynamically if present in target services
        for (const s of targetServices) {
            for (const env of s.envVars) {
                if (env.key === 'DB_HOST' && env.value.includes('aivencloud.com')) dbHost = env.value;
                if (env.key === 'DB_PORT' && env.value) dbPort = parseInt(env.value, 10);
                if (env.key === 'DB_USER' && env.value) dbUser = env.value;
                if (env.key === 'DB_PASS' && env.value) dbPass = env.value;
                if (env.key === 'DB_NAME' && env.value) dbName = env.value;
            }
        }

        console.log(`\nDB Credentials resolved: Host=${dbHost}:${dbPort}, User=${dbUser}, DB=${dbName}`);

        const { tablesList, tableOverviews, indexAudits, orphanIntegrityAudits, biResults, suspicionReport } = await inspectDatabase({
            host: dbHost,
            port: dbPort,
            user: dbUser,
            password: dbPass,
            database: dbName
        });

        // Scan local codebase for table & env mapping
        const codebaseScanResults = scanCodebaseForDatabaseAndEnvUsage(tablesList);

        // Construct final clean overview
        let output = `=`.repeat(80) + `\n`;
        output += `DYNAMIC RENDER ENVIRONMENT & DEEP PLATFORM DIAGNOSTIC OVERVIEW\n`;
        output += `Generated at: ${new Date().toISOString()}\n`;
        output += `=`.repeat(80) + `\n\n`;

        output += `SYSTEM ARCHITECTURE & ACTIVE TARGET SERVICES (EXACTLY 5):\n`;
        output += `-`.repeat(80) + `\n`;
        for (const s of targetServices) {
            output += `* ${s.archLabel}:\n`;
            output += `  Local Folder:   ${s.localFolder}\n`;
            output += `  Render URL:     ${s.url || 'N/A'}\n`;
            output += `  Render Service: ${s.name} (ID: ${s.id})\n`;
            output += `  Tracked Branch: ${s.branch} | Auto-Deploy: ${s.autoDeploy}\n`;
            if (s.latestDeploy) {
                output += `  Latest Deploy:  Status=${s.latestDeploy.status} | Commit=${s.latestDeploy.commitId?.substring(0, 7)} ("${s.latestDeploy.commitMsg?.replace(/\r?\n/g, ' ')}")\n`;
            }
            output += `\n`;
        }

        output += `=`.repeat(80) + `\n`;
        output += `SECTION 1: EXACT 5 TARGET RENDER SERVICES LIVE ENVIRONMENT VARIABLES\n`;
        output += `=`.repeat(80) + `\n`;

        for (const s of targetServices) {
            output += `\n[${s.archLabel}] -> ${s.name}\n`;
            output += `Service ID:     ${s.id}\n`;
            output += `Service Type:   ${s.type}\n`;
            output += `Render URL:     ${s.url || 'N/A'}\n`;
            output += `Tracked Branch: ${s.branch} | Auto-Deploy: ${s.autoDeploy}\n`;
            if (s.latestDeploy) {
                output += `Latest Deploy:  ID=${s.latestDeploy.id} | Status=${s.latestDeploy.status} | Commit=${s.latestDeploy.commitId?.substring(0, 7)}\n`;
            }
            output += `Environment Variables (${s.envVars.length}):\n`;
            for (const env of s.envVars) {
                output += `  ${env.key} = ${env.value}\n`;
            }
            output += `-`.repeat(60) + `\n`;
        }

        output += `\n` + `=`.repeat(80) + `\n`;
        output += `SECTION 2: CROSS-SERVICE ENVIRONMENT SYNC & DISCREPANCY AUDIT\n`;
        output += `=`.repeat(80) + `\n`;

        for (const audit of envSyncAudit) {
            output += `\nKEY: ${audit.key.padEnd(20)} | Status: ${audit.isSynced ? '✅ PERFECTLY SYNCED' : '⚠️ MISMATCH DETECTED'}\n`;
            output += `Configured in ${audit.entries.length} services:\n`;
            for (const entry of audit.entries) {
                output += `  - [${entry.label}] ${entry.service}: ${entry.value}\n`;
            }
            output += `-`.repeat(60) + `\n`;
        }

        output += `\n` + `=`.repeat(80) + `\n`;
        output += `SECTION 3: LIVE BUSINESS INTELLIGENCE & PLATFORM FINANCIAL METRICS\n`;
        output += `=`.repeat(80) + `\n`;

        if (biResults.userSummary) {
            output += `\nA. USER BASE & WALLET BALANCES:\n`;
            output += `  Total Registered Users:  ${biResults.userSummary.total_users}\n`;
            output += `  Total Active User Balance: ${biResults.userSummary.total_balance || '0.00'} ETB\n`;
            output += `  Total Platform Spent:      ${biResults.userSummary.total_spent || '0.00'} ETB\n`;
            output += `  Blocked Users:            ${biResults.userSummary.blocked_users}\n`;
        }

        if (biResults.depositSummary) {
            output += `\nB. DEPOSIT TRANSACTION VOLUME BY STATUS:\n`;
            for (const dep of biResults.depositSummary) {
                output += `  - Status '${dep.status.padEnd(10)}': ${String(dep.count).padEnd(6)} deposits | Volume: ${dep.total_amount || '0.00'} ETB\n`;
            }
        }

        if (biResults.orderSummary) {
            output += `\nC. SMM ORDERS VOLUME BY STATUS:\n`;
            for (const ord of biResults.orderSummary) {
                output += `  - Status '${ord.status.padEnd(10)}': ${String(ord.count).padEnd(6)} orders | Revenue: ${ord.total_charge || '0.00'} ETB | Cost: ${ord.total_reseller_cost || '0.00'} ETB\n`;
            }
        }

        if (biResults.botBreakdown) {
            output += `\nD. USER & BALANCE BREAKDOWN BY BOT INSTANCE:\n`;
            for (const bot of biResults.botBreakdown) {
                output += `  - Bot ID '${bot.bot_id || 'DEFAULT'}': ${bot.user_count} users | Total Balance: ${bot.total_balance || '0.00'} ETB\n`;
            }
        }

        output += `\n` + `=`.repeat(80) + `\n`;
        output += `SECTION 4: CODEBASE-TO-DATABASE MAPPING & STATIC CODE AUDIT\n`;
        output += `=`.repeat(80) + `\n`;

        for (const scan of codebaseScanResults) {
            output += `\n[${scan.archLabel}] -> Folder: ${scan.folder}\n`;
            output += `Files Scanned: ${scan.totalFilesScanned}\n`;
            output += `Environment Variables Used in Code (${scan.envVarUsages.length}): ${scan.envVarUsages.join(', ') || 'None'}\n`;
            if (scan.hardcodedSecretsFound.length > 0) {
                output += `  ⚠️ POTENTIAL HARDCODED SECRETS IN: ${scan.hardcodedSecretsFound.join(', ')}\n`;
            }

            output += `Database Table References in Code:\n`;
            for (const [tbl, fileRefs] of Object.entries(scan.tableReferences)) {
                if (fileRefs.length > 0) {
                    output += `  - Table '${tbl}': Referenced in ${fileRefs.length} files (${fileRefs.slice(0, 5).join(', ')}${fileRefs.length > 5 ? '...' : ''})\n`;
                }
            }
            output += `-`.repeat(60) + `\n`;
        }

        output += `\n` + `=`.repeat(80) + `\n`;
        output += `SECTION 5: HIGH SUSPICION & FRAUD INVESTIGATION REPORT\n`;
        output += `=`.repeat(80) + `\n`;

        function fmtRow(row) {
            return Object.entries(row).map(([k, v]) => `${k}=${v}`).join(' | ');
        }

        // 1. Stuck Pending Deposits
        output += `\n[INVESTIGATION 1] STUCK PENDING DEPOSITS (>24 hours old):\n`;
        if (suspicionReport.stuckDeposits?.length > 0) {
            output += `  🚨 ALERT: ${suspicionReport.stuckDeposits.length} deposits have been pending for over 24 hours!\n`;
            const totalStuck = suspicionReport.stuckDeposits.reduce((s, r) => s + parseFloat(r.amount), 0);
            output += `  Total Value At Risk: ${totalStuck.toFixed(2)} ETB\n`;
            for (const r of suspicionReport.stuckDeposits) {
                output += `  >> user_id=${r.user_id} | bot=${r.bot_id} | amount=${r.amount} ETB | hours_pending=${r.hours_pending} | tx_ref=${r.tx_ref}\n`;
            }
        } else {
            output += `  ✅ No stuck pending deposits found.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 2. Abnormally High Wallet Balances
        output += `\n[INVESTIGATION 2] ABNORMALLY HIGH WALLET BALANCES (>5000 ETB):\n`;
        if (suspicionReport.highBalanceUsers?.length > 0) {
            output += `  ⚠️ ${suspicionReport.highBalanceUsers.length} users hold suspiciously high balances:\n`;
            for (const r of suspicionReport.highBalanceUsers) {
                output += `  >> tg_id=${r.tg_id} | bot=${r.bot_id} | username=${r.username} | balance=${r.balance} ETB | spent=${r.total_spent} ETB | blocked=${r.is_blocked}\n`;
            }
        } else {
            output += `  ✅ No users with abnormally high balances found.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 3. High Balance + No Orders
        output += `\n[INVESTIGATION 3] HIGH BALANCE WITH ZERO ORDERS (>1000 ETB, never ordered):\n`;
        if (suspicionReport.highBalanceNoSpend?.length > 0) {
            output += `  🚨 SUSPICIOUS: ${suspicionReport.highBalanceNoSpend.length} users hold large balances but have NEVER placed an order:\n`;
            for (const r of suspicionReport.highBalanceNoSpend) {
                output += `  >> tg_id=${r.tg_id} | bot=${r.bot_id} | username=${r.username} | balance=${r.balance} ETB | orders=${r.order_count}\n`;
            }
        } else {
            output += `  ✅ No high-balance zero-order accounts found.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 4. Rapid Deposit Patterns
        output += `\n[INVESTIGATION 4] RAPID DEPOSIT BURSTS (3+ successful deposits within 1 hour):\n`;
        if (suspicionReport.rapidDepositors?.length > 0) {
            output += `  ⚠️ ${suspicionReport.rapidDepositors.length} users made rapid burst deposits (possible payment testing or manipulation):\n`;
            for (const r of suspicionReport.rapidDepositors) {
                output += `  >> user_id=${r.user_id} | bot=${r.bot_id} | count=${r.deposit_count} | total=${r.total_deposited} ETB | from=${r.first_at} to ${r.last_at}\n`;
            }
        } else {
            output += `  ✅ No rapid deposit burst patterns detected.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 5. Stuck Orders
        output += `\n[INVESTIGATION 5] STUCK ORDERS IN PROGRESS (>12 hours):\n`;
        if (suspicionReport.stuckOrders?.length > 0) {
            output += `  ⚠️ ${suspicionReport.stuckOrders.length} orders have been stuck in progress for over 12 hours:\n`;
            for (const r of suspicionReport.stuckOrders) {
                output += `  >> id=${r.id} | user=${r.user_id} | service=${r.service_name} | qty=${r.quantity} | charge=${r.charge} ETB | status=${r.status} | hours_stuck=${r.hours_stuck}\n`;
            }
        } else {
            output += `  ✅ No stuck in-progress orders found.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 6. Loss Orders (reseller cost > charge)
        output += `\n[INVESTIGATION 6] MARGIN LOSS ORDERS (reseller cost > customer charge):\n`;
        if (suspicionReport.lossOrders?.length > 0) {
            const totalLoss = suspicionReport.lossOrders.reduce((s, r) => s + parseFloat(r.loss_amount), 0);
            output += `  🚨 CRITICAL: ${suspicionReport.lossOrders.length} orders are costing more than what was charged! Total Loss: ${totalLoss.toFixed(2)} ETB\n`;
            for (const r of suspicionReport.lossOrders) {
                output += `  >> id=${r.id} | user=${r.user_id} | service=${r.service_name} | charge=${r.charge} ETB | cost=${r.reseller_cost} ETB | LOSS=${r.loss_amount} ETB\n`;
            }
        } else {
            output += `  ✅ No margin loss orders detected.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 7. Self-Referrals
        output += `\n[INVESTIGATION 7] SELF-REFERRAL ABUSE (user referred by themselves):\n`;
        if (suspicionReport.selfReferrals?.length > 0) {
            output += `  🚨 ${suspicionReport.selfReferrals.length} accounts are self-referred (circular referral abuse):\n`;
            for (const r of suspicionReport.selfReferrals) {
                output += `  >> tg_id=${r.tg_id} | bot=${r.bot_id} | username=${r.username} | referral_code=${r.referral_code} | referred_by=${r.referred_by}\n`;
            }
        } else {
            output += `  ✅ No self-referral abuse detected.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 8. Non-Telegram Accounts
        output += `\n[INVESTIGATION 8] NON-TELEGRAM AUTH ACCOUNTS (Google/Email/Unknown):\n`;
        if (suspicionReport.nonTelegramAccounts?.length > 0) {
            output += `  ⚠️ ${suspicionReport.nonTelegramAccounts.length} accounts use non-Telegram authentication:\n`;
            for (const r of suspicionReport.nonTelegramAccounts) {
                output += `  >> tg_id=${r.tg_id} | bot=${r.bot_id} | username=${r.username} | provider=${r.auth_provider} | email=${r.email} | balance=${r.balance} ETB\n`;
            }
        } else {
            output += `  ✅ All accounts use standard Telegram authentication.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 9. Duplicate Phone Numbers
        output += `\n[INVESTIGATION 9] DUPLICATE PHONE NUMBERS (multi-account on same phone):\n`;
        if (suspicionReport.duplicatePhones?.length > 0) {
            output += `  🚨 ${suspicionReport.duplicatePhones.length} phone numbers are registered to multiple accounts:\n`;
            for (const r of suspicionReport.duplicatePhones) {
                output += `  >> phone=${r.phone_number} | account_count=${r.account_count} | tg_ids=${r.tg_ids} | usernames=${r.usernames}\n`;
            }
        } else {
            output += `  ✅ No duplicate phone registrations found.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 10. Balance vs Deposit Reconciliation
        output += `\n[INVESTIGATION 10] BALANCE RECONCILIATION (wallet balance > total successful deposits):\n`;
        if (suspicionReport.balanceMismatch?.length > 0) {
            output += `  🚨 ${suspicionReport.balanceMismatch.length} users have wallet balances exceeding their total verified deposits (possible admin credit abuse or manipulation):\n`;
            for (const r of suspicionReport.balanceMismatch) {
                output += `  >> tg_id=${r.tg_id} | bot=${r.bot_id} | username=${r.username} | wallet=${r.wallet_balance} ETB | deposited=${r.total_deposited} ETB | excess=${r.excess_balance} ETB\n`;
            }
        } else {
            output += `  ✅ All wallet balances reconcile with verified deposits.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 11. Blocked Users with Active Orders
        output += `\n[INVESTIGATION 11] BLOCKED USERS WITH ACTIVE ORDERS:\n`;
        if (suspicionReport.blockedWithOrders?.length > 0) {
            output += `  ⚠️ ${suspicionReport.blockedWithOrders.length} BLOCKED users still have active pending/in-progress orders:\n`;
            for (const r of suspicionReport.blockedWithOrders) {
                output += `  >> tg_id=${r.tg_id} | bot=${r.bot_id} | username=${r.username} | balance=${r.balance} ETB | active_orders=${r.active_orders}\n`;
            }
        } else {
            output += `  ✅ No blocked users with active orders.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        // 12. High Failed Deposit Counts
        output += `\n[INVESTIGATION 12] REPEATED FAILED DEPOSIT ATTEMPTS (>=5 failures):\n`;
        if (suspicionReport.highFailedDepositors?.length > 0) {
            output += `  ⚠️ ${suspicionReport.highFailedDepositors.length} users have 5+ failed deposit attempts (possible payment bypass testing):\n`;
            for (const r of suspicionReport.highFailedDepositors) {
                output += `  >> user_id=${r.user_id} | bot=${r.bot_id} | failed_count=${r.failed_count} | total_attempted=${r.total_attempted} ETB\n`;
            }
        } else {
            output += `  ✅ No users with excessive failed deposit attempts.\n`;
        }
        output += `-`.repeat(60) + `\n`;

        output += `\n` + `=`.repeat(80) + `\n`;
        output += `SECTION 6: DATABASE PERFORMANCE, INDEX COVERAGE & INTEGRITY AUDIT\n`;
        output += `=`.repeat(80) + `\n`;

        output += `\nA. INDEX COVERAGE AUDIT FOR HIGH-TRAFFIC QUERY COLUMNS:\n`;
        output += `-`.repeat(80) + `\n`;
        for (const idx of indexAudits) {
            output += `Table: ${idx.tableName.padEnd(25)} | Rows: ${String(idx.rowCount).padEnd(6)} | Total Indexes: ${idx.totalIndexes}\n`;
            output += `  Indexed Columns: ${idx.indexedColumns.join(', ') || 'None'}\n`;
            if (idx.missingRecommendedIndexes.length > 0) {
                output += `  ⚠️ MISSING INDEX ON: ${idx.missingRecommendedIndexes.join(', ')} (Consider adding index for faster queries!)\n`;
            } else {
                output += `  ✅ Index coverage looks great!\n`;
            }
            output += `-`.repeat(60) + `\n`;
        }

        output += `\nB. DATA INTEGRITY & ORPHAN RECORD AUDIT:\n`;
        output += `-`.repeat(80) + `\n`;
        for (const orphan of orphanIntegrityAudits) {
            output += `Orphan Check: Table '${orphan.table}' column '${orphan.fkCol}' -> '${orphan.refTable}.${orphan.refCol}'\n`;
            if (orphan.orphanCount > 0) {
                output += `  ⚠️ WARNING: Found ${orphan.orphanCount} orphan records in '${orphan.table}' without a matching '${orphan.refTable}' user!\n`;
            } else {
                output += `  ✅ 0 orphan records found. Data integrity is intact!\n`;
            }
            output += `-`.repeat(60) + `\n`;
        }

        output += `\n` + `=`.repeat(80) + `\n`;
        output += `SECTION 6: LIVE DATABASE TABLE OVERVIEW & SCHEMA\n`;
        output += `Database Engine: MySQL (Aiven Cloud)\n`;
        output += `Database Host: ${dbHost}:${dbPort}\n`;
        output += `Database Name: ${dbName}\n`;
        output += `Total Tables Found: ${tableOverviews.length}\n`;
        output += `=`.repeat(80) + `\n\n`;

        for (const t of tableOverviews) {
            output += `================================================================================\n`;
            output += `TABLE NAME: ${t.tableName}\n`;
            output += `ROW COUNT:  ${t.rowCount}\n`;
            output += `--------------------------------------------------------------------------------\n`;
            output += `COLUMNS STRUCTURE:\n`;
            for (const col of t.columns) {
                output += `  - ${col.Field.padEnd(25)} | ${col.Type.padEnd(20)} | Null:${(col.Null || '').padEnd(4)} | Key:${(col.Key || '').padEnd(3)} | Default:${col.Default || 'NULL'}\n`;
            }
            output += `\nCREATE TABLE SQL DDL:\n${t.createTableSql}\n`;
            output += `================================================================================\n\n`;
        }

        const targetPath = 'D:\\next\\apps\\mini-app\\DYNAMIC_ENV_DB_OVERVIEW.txt';
        fs.writeFileSync(targetPath, output, 'utf-8');
        console.log(`\n🎉 SUCCESS! Deep platform analysis generated for exact 5 services at: ${targetPath}`);

    } catch (err) {
        console.error('❌ Error during execution:', err);
        process.exit(1);
    }
}

main();
