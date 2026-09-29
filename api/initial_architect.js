/**
 * PLATFORM INITIAL ARCHITECT & BOOTSTRAP GENERATOR
 * ================================================================================
 * Usage:
 *   1. Fill out or update the PLATFORM_CONFIG object below with your new app settings.
 *   2. Run: node initial_architect.js
 *   3. It will generate your customized fetch_render_and_db.js script, setup
 *      AGENT_PROMPT.md, and create the Antigravity IDE Knowledge Base (KI) folder.
 *      It will ALSO generate PROMPT_DOCUMENTATION.html with the AI Prompt Playbook.
 * ================================================================================
 */

import fs from 'fs';
import path from 'path';

// ================================================================================
// 🛠️ STEP 1: DEFINE YOUR NEW PLATFORM CONFIGURATION HERE
// ================================================================================
const PLATFORM_CONFIG = {
    // Platform Name & Unique Identifier Slug
    platformName: "Paxyoo Platform",
    platformSlug: "paxyoo_platform",

    // Render API Bearer Token
    renderApiKey: "rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o",

    // Active Database Credentials
    dbConfig: {
        host: "mysql-257083c1-abatejohannes-ad20.d.aivencloud.com",
        port: 26020,
        user: "avnadmin",
        password: "AVNS_D2aSzhI2ObVlQ5HIOw2",
        database: "defaultdb"
    },

    // Target Services (Add all client, server, admin, and bot microservices here)
    targetServices: [
        {
            label: "HIS CLIENT client",
            serviceName: "paxyoo",
            serviceId: "srv-d8u2hq7avr4c73a6ug2g",
            url: "https://paxyoo.onrender.com",
            localFolder: "D:\\next\\apps\\mini-app"
        },
        {
            label: "HIS CLIENT server",
            serviceName: "back9090-1",
            serviceId: "srv-d8kk5d7avr4c739jnob0",
            url: "https://back9090-adyx.onrender.com",
            localFolder: "D:\\next\\apps\\mini-app\\api"
        },
        {
            label: "HIS ADMIN CLIENT",
            serviceName: "mini-app-admin",
            serviceId: "srv-d8u5550js32c739c3qmg",
            url: "https://mini-app-admin.onrender.com",
            localFolder: "D:\\next\\apps\\mini-app-admin"
        },
        {
            label: "HIS ADMIN SERVER",
            serviceName: "padmin121-1",
            serviceId: "srv-da62fmmk1f9s738qt07g",
            url: "https://padmin121-1.onrender.com",
            localFolder: "D:\\next\\apps\\mini-app-admin\\server"
        },
        {
            label: "ITS BOT",
            serviceName: "pax_bot121",
            serviceId: "srv-d8p7gl37uimc739tc680",
            url: "https://pax-bot121-tcqq.onrender.com",
            localFolder: "D:\\next\\paxyo_bot"
        }
    ]
};

// ================================================================================
// 🏗️ STEP 2: GENERATE CUSTOMIZED FETCH_RENDER_AND_DB.JS CODE
// ================================================================================
function generateFetchRenderAndDbScript(config) {
    const configJson = JSON.stringify(config, null, 4);

    return `import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

/**
 * AUTO-GENERATED DIAGNOSTIC & KNOWLEDGE TRACKER FOR: ${config.platformName}
 * Created via initial_architect.js on ${new Date().toISOString()}
 */

const PLATFORM_CONFIG = ${configJson};

const RENDER_API_KEY = PLATFORM_CONFIG.renderApiKey;
const EXACT_TARGET_SERVICES = PLATFORM_CONFIG.targetServices;
const DEFAULT_DB = PLATFORM_CONFIG.dbConfig;

function curlGet(url) {
    const cmd = \`curl.exe -s -H "Authorization: Bearer \${RENDER_API_KEY}" -H "Accept: application/json" "\${url}"\`;
    const stdout = execSync(cmd, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
    return JSON.parse(stdout);
}

function fetchExactTargetRenderServices() {
    if (!Array.isArray(EXACT_TARGET_SERVICES) || EXACT_TARGET_SERVICES.length === 0) {
        console.warn("⚠️ No target services defined in PLATFORM_CONFIG.targetServices.");
        return [];
    }

    console.log(\`Fetching environment variables strictly for \${EXACT_TARGET_SERVICES.length} target services defined in config...\`);
    const matchedServices = [];

    for (const target of EXACT_TARGET_SERVICES) {
        if (!target || !target.serviceId) continue;
        console.log(\`🎯 Fetching live env vars & deploy info strictly for [\${target.label}] \${target.serviceName} (\${target.serviceId})...\`);
        let envVars = [];
        let serviceInfo = null;
        let latestDeploy = null;

        try {
            const envData = curlGet(\`https://api.render.com/v1/services/\${target.serviceId}/env-vars?limit=100\`);
            envVars = (envData || []).map(e => e.envVar || e);
        } catch (e) {
            console.error(\`Failed to fetch env vars for \${target.serviceName}: \${e.message}\`);
        }

        try {
            serviceInfo = curlGet(\`https://api.render.com/v1/services/\${target.serviceId}\`);
        } catch (e) {
            console.error(\`Failed to fetch service info for \${target.serviceName}: \${e.message}\`);
        }

        try {
            const deploys = curlGet(\`https://api.render.com/v1/services/\${target.serviceId}/deploys?limit=1\`);
            if (deploys && deploys.length > 0) {
                latestDeploy = deploys[0].deploy;
            }
        } catch (e) {
            console.error(\`Failed to fetch deploy info for \${target.serviceName}: \${e.message}\`);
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

    console.log(\`\\nSuccessfully fetched exact \${matchedServices.length} target services.\`);
    return matchedServices;
}

function auditEnvironmentSync(targetServices) {
    console.log('\\nRunning Cross-Service Environment Sync Audit...');
    const auditResults = [];
    const keyMap = {};

    const criticalKeys = ['DB_HOST', 'DB_NAME', 'DB_USER', 'BOT_TOKEN', 'CHAPA_SECRET_KEY', 'GODOFPANEL_API_KEY'];

    for (const key of criticalKeys) {
        keyMap[key] = [];
        for (const s of targetServices) {
            const found = s.envVars.find(e => e.key === key);
            if (found) {
                keyMap[key].push({ service: s.name, label: s.archLabel, value: found.value });
            }
        }
    }

    for (const key of criticalKeys) {
        const entries = keyMap[key];
        if (entries.length === 0) continue;
        const uniqueValues = Array.from(new Set(entries.map(e => e.value)));
        auditResults.push({ key, isSynced: uniqueValues.length === 1, uniqueCount: uniqueValues.length, entries });
    }

    return auditResults;
}

function scanCodebaseForDatabaseAndEnvUsage(tablesList) {
    console.log('\\nScanning local codebases across target services...');
    const codebaseScanResults = [];

    function getAllFiles(dirPath, arrayOfFiles = []) {
        if (!fs.existsSync(dirPath)) return arrayOfFiles;
        const files = fs.readdirSync(dirPath);

        files.forEach((file) => {
            const fullPath = path.join(dirPath, file);
            if (['node_modules', '.git', 'dist', 'build', 'tmp'].includes(file)) return;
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

                tablesList.forEach(t => {
                    const regex = new RegExp(\`\\\\b\${t}\\\\b\`, 'gi');
                    if (regex.test(content)) tableReferences[t].push(relativePath);
                });

                const envRegexNode = /process\\.env\\.([A_Z0-9_]+)/g;
                const envRegexVite = /import\\.meta\\.env\\.([A_Z0-9_]+)/g;
                const envRegexPhp = /(?:getenv\\(['"]|getEnvVar\\(['"]|\\$_ENV\\(['"]|\\$_SERVER\\(['"])([A_Z0-9_]+)/g;

                let match;
                while ((match = envRegexNode.exec(content)) !== null) envVarUsages.add(match[1]);
                while ((match = envRegexVite.exec(content)) !== null) envVarUsages.add(match[1]);
                while ((match = envRegexPhp.exec(content)) !== null) envVarUsages.add(match[1]);

                if (/(?:bot_token|secret_key|api_key)\\s*[:=]\\s*['"][a-zA-Z0-9_-]{20,}['"]/i.test(content) && !filePath.includes('fetch_render_and_db.js')) {
                    hardcodedSecretsFound.push(relativePath);
                }
            } catch (e) {}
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

async function runBusinessIntelligenceQueries(connection) {
    console.log('\\nExecuting Business Intelligence Analytics...');
    const biResults = {};
    try {
        const [tables] = await connection.query('SHOW TABLES');
        const tablesList = tables.map(r => Object.values(r)[0]);

        if (tablesList.includes('auth')) {
            const [userSummary] = await connection.query(
                \`SELECT COUNT(*) as total_users, SUM(balance) as total_balance, SUM(total_spent) as total_spent, SUM(CASE WHEN is_blocked = 1 THEN 1 ELSE 0 END) as blocked_users FROM auth\`
            );
            biResults.userSummary = userSummary[0];
            const [botBreakdown] = await connection.query(
                \`SELECT bot_id, COUNT(*) as user_count, SUM(balance) as total_balance FROM auth GROUP BY bot_id\`
            );
            biResults.botBreakdown = botBreakdown;
        }

        if (tablesList.includes('deposits')) {
            const [depositSummary] = await connection.query(
                \`SELECT status, COUNT(*) as count, SUM(amount) as total_amount FROM deposits GROUP BY status\`
            );
            biResults.depositSummary = depositSummary;
        }

        if (tablesList.includes('orders')) {
            const [orderSummary] = await connection.query(
                \`SELECT status, COUNT(*) as count, SUM(charge) as total_charge, SUM(reseller_cost) as total_reseller_cost FROM orders GROUP BY status\`
            );
            biResults.orderSummary = orderSummary;
        }
    } catch (e) {
        console.error('Business intelligence query notice:', e.message);
    }
    return biResults;
}

async function syncRenderEnvVarsToDatabase(connection, targetServices) {
    console.log('\\nStoring & Tracking Render Environment Variables in MySQL (render_env_vars table)...');
    try {
        await connection.query(\`
            CREATE TABLE IF NOT EXISTS render_env_vars (
                id INT AUTO_INCREMENT PRIMARY KEY,
                service_name VARCHAR(100) NOT NULL,
                service_id VARCHAR(100) NOT NULL,
                env_key VARCHAR(255) NOT NULL,
                env_value TEXT,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY idx_service_key (service_name, env_key)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        \`);

        let insertedCount = 0;
        if (targetServices && Array.isArray(targetServices)) {
            for (const s of targetServices) {
                for (const env of s.envVars) {
                    await connection.query(\`
                        INSERT INTO render_env_vars (service_name, service_id, env_key, env_value, updated_at)
                        VALUES (?, ?, ?, ?, NOW())
                        ON DUPLICATE KEY UPDATE env_value = VALUES(env_value), updated_at = NOW();
                    \`, [s.name, s.id, env.key, env.value]);
                    insertedCount++;
                }
            }

            // Prune legacy/unlisted services not in the configured target list
            const allowedServiceIds = targetServices.map(s => s.id).filter(Boolean);
            if (allowedServiceIds.length > 0) {
                const placeholders = allowedServiceIds.map(() => '?').join(',');
                await connection.query(\`
                    DELETE FROM render_env_vars WHERE service_id NOT IN (\${placeholders});
                \`, allowedServiceIds);
            }
        }
        console.log(\`✅ Successfully stored/updated \${insertedCount} Render env var rows in database table 'render_env_vars'.\`);
    } catch (e) {
        console.error('Failed to sync Render env vars to DB:', e.message);
    }
}

async function inspectDatabase(dbConfig, targetServices = []) {
    console.log('\\nConnecting to MySQL Database...');
    console.log(\`Host: \${dbConfig.host}:\${dbConfig.port}, User: \${dbConfig.user}, DB: \${dbConfig.database}\`);

    let connection;
    try {
        connection = await mysql.createConnection({
            host: dbConfig.host,
            port: dbConfig.port,
            user: dbConfig.user,
            password: dbConfig.password,
            database: dbConfig.database
        });
    } catch (err) {
        console.warn('⚠️ Connection without explicit SSL option failed, retrying with SSL fallback:', err.message);
        connection = await mysql.createConnection({
            host: dbConfig.host,
            port: dbConfig.port,
            user: dbConfig.user,
            password: dbConfig.password,
            database: dbConfig.database,
            ssl: { rejectUnauthorized: false }
        });
    }

    console.log('✅ Connected to MySQL successfully!');

    await syncRenderEnvVarsToDatabase(connection, targetServices);

    const [tables] = await connection.query('SHOW TABLES');
    const tableOverviews = [];
    const indexAudits = [];
    const orphanIntegrityAudits = [];
    const tablesList = tables.map(r => Object.values(r)[0]);

    for (const tableName of tablesList) {
        const [countResult] = await connection.query(\`SELECT COUNT(*) as count FROM \\\`\${tableName}\\\`\`);
        const rowCount = countResult[0].count;
        const [columns] = await connection.query(\`DESCRIBE \\\`\${tableName}\\\`\`);
        const [createTableResult] = await connection.query(\`SHOW CREATE TABLE \\\`\${tableName}\\\`\`);
        const createTableSql = createTableResult[0]['Create Table'];
        const [indexes] = await connection.query(\`SHOW INDEX FROM \\\`\${tableName}\\\`\`);

        tableOverviews.push({ tableName, rowCount, columns, createTableSql });
    }

    const biResults = await runBusinessIntelligenceQueries(connection);

    await connection.end();
    return { tablesList, tableOverviews, indexAudits, orphanIntegrityAudits, biResults };
}

async function main() {
    try {
        const targetServices = fetchExactTargetRenderServices();
        const envSyncAudit = auditEnvironmentSync(targetServices);

        // Strictly use configured database credentials from PLATFORM_CONFIG (source of truth from initial_architect.js)
        const dbHost = DEFAULT_DB.host;
        const dbPort = DEFAULT_DB.port;
        const dbUser = DEFAULT_DB.user;
        const dbPass = DEFAULT_DB.password;
        const dbName = DEFAULT_DB.database;

        console.log(\`\\nDB Credentials resolved: Host=\${dbHost}:\${dbPort}, User=\${dbUser}, DB=\${dbName}\`);

        const { tablesList, tableOverviews, indexAudits, orphanIntegrityAudits, biResults } = await inspectDatabase({
            host: dbHost,
            port: dbPort,
            user: dbUser,
            password: dbPass,
            database: dbName
        }, targetServices);

        const codebaseScanResults = scanCodebaseForDatabaseAndEnvUsage(tablesList);

        let output = \`=\`.repeat(80) + \`\\n\`;
        output += \`\${PLATFORM_CONFIG.platformName.toUpperCase()} DIAGNOSTIC OVERVIEW\\n\`;
        output += \`Generated at: \${new Date().toISOString()}\\n\`;
        output += \`=\`.repeat(80) + \`\\n\\n\`;

        output += \`SYSTEM ARCHITECTURE & ACTIVE TARGET SERVICES (\${targetServices.length}):\\n\`;
        output += \`-\`.repeat(80) + \`\\n\`;
        for (const s of targetServices) {
            output += \`* \${s.archLabel}:\\n\`;
            output += \`  Local Folder:   \${s.localFolder}\\n\`;
            output += \`  Render URL:     \${s.url || 'N/A'}\\n\`;
            output += \`  Render Service: \${s.name} (ID: \${s.id})\\n\`;
            output += \`\\n\`;
        }

        output += \`=\`.repeat(80) + \`\\n\`;
        output += \`SECTION 1: TARGET RENDER SERVICES LIVE ENVIRONMENT VARIABLES\\n\`;
        output += \`=\`.repeat(80) + \`\\n\`;

        for (const s of targetServices) {
            output += \`\\n[\${s.archLabel}] -> \${s.name}\\n\`;
            output += \`Environment Variables (\${s.envVars.length}):\\n\`;
            for (const env of s.envVars) {
                output += \`  \${env.key} = \${env.value}\\n\`;
            }
            output += \`-\`.repeat(60) + \`\\n\`;
        }

        output += \`\\n\` + \`=\`.repeat(80) + \`\\n\`;
        output += \`SECTION 2: DATABASE OVERVIEW (\${tablesList.length} TABLES)\\n\`;
        output += \`=\`.repeat(80) + \`\\n\`;

        for (const tbl of tableOverviews) {
            output += \`\\nTABLE: \${tbl.tableName} (Row Count: \${tbl.rowCount})\\n\`;
            output += \`\${tbl.createTableSql}\\n\`;
            output += \`-\`.repeat(60) + \`\\n\`;
        }

        // Save output text file
        const txtPath = path.join(process.cwd(), 'DYNAMIC_ENV_DB_OVERVIEW.txt');
        fs.writeFileSync(txtPath, output, 'utf-8');
        console.log(\`\\n🎉 Saved overview to: \${txtPath}\`);

        // Save Master Markdown Knowledge Base
        const masterMdFilename = \`\${PLATFORM_CONFIG.platformSlug.toUpperCase()}_MASTER_KNOWLEDGE.md\`;
        const masterMdPath = path.join(process.cwd(), masterMdFilename);

        let mdContent = \`# \${PLATFORM_CONFIG.platformName.toUpperCase()} — MASTER KNOWLEDGE BASE\\n\\n\`;
        mdContent += \`> **Generated at:** \${new Date().toISOString()}\\n\\n\`;
        mdContent += \`## 1. SERVICES & ARCHITECTURE\\n\\n\`;
        for (const s of targetServices) {
            mdContent += \`- **\${s.archLabel}**: \\\`\${s.name}\\\` (\\\`\${s.id}\\\`) - URL: \${s.url} - Workspace: \\\`\${s.localFolder}\\\`\\n\`;
        }
        mdContent += \`\\n---\\n\\n## 2. DIAGNOSTICS & DB DETAILS\\n\\n\\\`\\\`\\\`text\\n\${output}\\n\\\`\\\`\\\`\\n\`;

        fs.writeFileSync(masterMdPath, mdContent, 'utf-8');
        console.log(\`✅ Saved master knowledge to: \${masterMdPath}\`);

        // Update Antigravity Knowledge Base Artifacts
        const userHome = process.env.USERPROFILE || process.env.HOME || '';
        if (userHome) {
            try {
                const kiBaseDir = path.join(userHome, '.gemini', 'antigravity-ide', 'knowledge', \`\${PLATFORM_CONFIG.platformSlug}_knowledge\`);
                const kiArtifactDir = path.join(kiBaseDir, 'artifacts');
                const kiArtifactPath = path.join(kiArtifactDir, \`\${PLATFORM_CONFIG.platformSlug}_knowledge.md\`);
                const kiMetaPath = path.join(kiBaseDir, 'metadata.json');

                if (!fs.existsSync(kiArtifactDir)) fs.mkdirSync(kiArtifactDir, { recursive: true });

                fs.writeFileSync(kiArtifactPath, mdContent, 'utf-8');
                console.log(\`✅ Updated Antigravity KI artifact: \${kiArtifactPath}\`);

                const metaObj = {
                    title: \`\${PLATFORM_CONFIG.platformName} - Master Knowledge Base\`,
                    summary: \`Unified master knowledge for \${PLATFORM_CONFIG.platformName} containing live env vars, services, and database diagnostics.\`,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                    references: [ masterMdPath, txtPath ]
                };
                fs.writeFileSync(kiMetaPath, JSON.stringify(metaObj, null, 2), 'utf-8');
                console.log(\`✅ Updated Antigravity KI metadata: \${kiMetaPath}\`);
            } catch (err) {
                console.warn(\`⚠️ Could not update Antigravity KI artifacts on C: drive (\${err.message}). Local project files generated successfully on D: drive.\`);
            }
        }

        // Build full ecosystem snapshot — bakes EVERYTHING into generate_prompt_docs.js
        const liveSnapshot = {
            generatedAt:    new Date().toISOString(),
            tablesList,
            tableRowCounts: Object.fromEntries(
                (tableOverviews || []).map(t => [t.tableName, t.rowCount])
            ),
            tableSchemas: Object.fromEntries(
                (tableOverviews || []).filter(t => t.createTableSql).map(t => [t.tableName, t.createTableSql])
            ),
            biResults,
            services: targetServices.map(s => ({
                label:              s.archLabel,
                name:               s.name,
                id:                 s.id,
                url:                s.url,
                localFolder:        s.localFolder,
                branch:             s.branch,
                autoDeploy:         s.autoDeploy,
                latestDeployStatus: s.latestDeploy?.status || 'unknown',
                latestDeployCommit: s.latestDeploy?.commitMsg || '',
                envVars: Object.fromEntries(
                    (s.envVars || []).map(e => [e.key, e.value])
                )
            })),
            envSyncAudit
        };
        const promptDocsPath = path.join(process.cwd(), 'generate_prompt_docs.js');
        if (fs.existsSync(promptDocsPath)) {
            try {
                const { writePromptDocumentation, syncLiveData } = await import('./generate_prompt_docs.js');
                syncLiveData(liveSnapshot);
                writePromptDocumentation(PLATFORM_CONFIG, process.cwd(), liveSnapshot);
            } catch (err) {
                console.warn('⚠️ Could not update prompt docs:', err.message);
            }
        } else {
            console.warn('⚠️ generate_prompt_docs.js not found — skipping live prompt docs update.');
        }

    } catch (err) {
        console.error('❌ Execution failed:', err);
    }
}

main();
`;
}

// ================================================================================
// 🚀 STEP 3: INITIALIZE PLATFORM FILES & ANTIGRAVITY KI FOLDER
// ================================================================================
async function bootstrapPlatform(config) {
    console.log(`=======================================================`);
    console.log(`🚀 INITIALIZING ARCHITECT FOR PLATFORM: ${config.platformName}`);
    console.log(`=======================================================`);

    const cwd = process.cwd();

    // 1. Write custom fetch_render_and_db.js
    const fetchScriptPath = path.join(cwd, 'fetch_render_and_db.js');
    const fetchScriptCode = generateFetchRenderAndDbScript(config);
    fs.writeFileSync(fetchScriptPath, fetchScriptCode, 'utf-8');
    console.log(`✅ Created customized diagnostic script: ${fetchScriptPath}`);

    // 2. Write or update AGENT_PROMPT.md
    const agentPromptPath = path.join(cwd, 'AGENT_PROMPT.md');
    if (!fs.existsSync(agentPromptPath)) {
        let agentPromptContent = `# ${config.platformName.toUpperCase()} — AGENT INSTRUCTIONS & ARCHITECTURE\n\n`;
        agentPromptContent += `This workspace is configured for **${config.platformName}**.\n\n`;
        agentPromptContent += `## Target Services:\n`;
        config.targetServices.forEach(s => {
            agentPromptContent += `- **${s.label}**: \`${s.serviceName}\` (${s.serviceId}) -> Path: \`${s.localFolder}\`\n`;
        });
        agentPromptContent += `\n## Operational Guidelines:\n`;
        agentPromptContent += `Run \`node fetch_render_and_db.js\` whenever environment variables or database schemas are updated to keep the system knowledge synced.\n`;

        fs.writeFileSync(agentPromptPath, agentPromptContent, 'utf-8');
        console.log(`✅ Initialized AGENT_PROMPT.md: ${agentPromptPath}`);
    }

    // 3. Initialize Antigravity IDE Knowledge Base Directory
    const userHome = process.env.USERPROFILE || process.env.HOME || '';
    if (userHome) {
        try {
            const kiBaseDir = path.join(userHome, '.gemini', 'antigravity-ide', 'knowledge', `${config.platformSlug}_knowledge`);
            const kiArtifactDir = path.join(kiBaseDir, 'artifacts');
            const kiArtifactPath = path.join(kiArtifactDir, `${config.platformSlug}_knowledge.md`);
            const kiMetaPath = path.join(kiBaseDir, 'metadata.json');

            if (!fs.existsSync(kiArtifactDir)) {
                fs.mkdirSync(kiArtifactDir, { recursive: true });
            }

            const initialArtifactContent = `# ${config.platformName.toUpperCase()} KNOWLEDGE BASE\n\nKnowledge base initialized for ${config.platformName}. Run \`node fetch_render_and_db.js\` to populate live diagnostics.\n`;
            fs.writeFileSync(kiArtifactPath, initialArtifactContent, 'utf-8');

            const initialMeta = {
                title: `${config.platformName} Master Knowledge`,
                summary: `Master knowledge base for ${config.platformName}`,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                references: [
                    path.join(cwd, `${config.platformSlug.toUpperCase()}_MASTER_KNOWLEDGE.md`),
                    path.join(cwd, 'DYNAMIC_ENV_DB_OVERVIEW.txt')
                ]
            };
            fs.writeFileSync(kiMetaPath, JSON.stringify(initialMeta, null, 2), 'utf-8');
            console.log(`✅ Created Antigravity KI Knowledge folder: ${kiBaseDir}`);
        } catch (err) {
            console.warn(`⚠️ Could not create Antigravity KI Knowledge folder on C: drive (${err.message}). Proceeding with local project files on D: drive.`);
        }
    }

    // Sync PLATFORM_CONFIG into generate_prompt_docs.js (updates EMBEDDED_CONFIG block)
    const promptDocsPath = path.join(cwd, 'generate_prompt_docs.js');
    if (fs.existsSync(promptDocsPath)) {
        try {
            const { writePromptDocumentation, syncPlatformConfig } = await import('./generate_prompt_docs.js');
            syncPlatformConfig(config, promptDocsPath);
            writePromptDocumentation(config, cwd);
        } catch (err) {
            console.warn('⚠️  Failed to execute generate_prompt_docs.js:', err.message);
        }
    } else {
        console.warn('⚠️  generate_prompt_docs.js not found in cwd — skipping prompt docs sync/generation.');
    }

    console.log(`\n=======================================================`);
    console.log(`🎉 ARCHITECT BOOTSTRAP COMPLETE!`);
    console.log(`=======================================================`);
    console.log(`Next step: Run 'node fetch_render_and_db.js' to generate full live diagnostics!`);
}

bootstrapPlatform(PLATFORM_CONFIG);
