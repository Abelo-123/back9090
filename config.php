<?php
/**
 * Global Configuration & Database Connection Helper
 */

// Simple dotenv parser
function loadEnv($dir) {
    $paths = [
        $dir . '/.env',
        $dir . '/../.env',
        $dir . '/../server/.env'
    ];
    foreach ($paths as $path) {
        if (file_exists($path)) {
            $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            foreach ($lines as $line) {
                if (strpos(trim($line), '#') === 0) continue;
                list($name, $value) = explode('=', $line, 2);
                $name = trim($name);
                $value = trim($value);
                
                // Strip quotes if present
                if (preg_match('/^"(.*)"$/', $value, $matches)) {
                    $value = $matches[1];
                } elseif (preg_match('/^\'(.*)\'$/', $value, $matches)) {
                    $value = $matches[1];
                }
                
                if (!array_key_exists($name, $_SERVER) && !array_key_exists($name, $_ENV)) {
                    putenv("{$name}={$value}");
                    $_ENV[$name] = $value;
                    $_SERVER[$name] = $value;
                }
            }
            break; // Load first found .env
        }
    }
}

loadEnv(__DIR__);

// Helper to get environment variables reliably
function getEnvVar($key, $default = null) {
    if (getenv($key) !== false) return getenv($key);
    if (isset($_ENV[$key])) return $_ENV[$key];
    if (isset($_SERVER[$key])) return $_SERVER[$key];
    return $default;
}

function requireEnvVar($key) {
    $value = getEnvVar($key);
    if ($value === null || $value === '') {
        error_log("[config] Missing required env var: {$key}");
        header('Content-Type: application/json');
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Server misconfigured']);
        exit;
    }
    return $value;
}

$dbHost = requireEnvVar('DB_HOST');
$dbPort = getEnvVar('DB_PORT', '3306');
$dbUser = requireEnvVar('DB_USER');
$dbPass = requireEnvVar('DB_PASS');
$dbName = requireEnvVar('DB_NAME');

try {
    $dsn = "mysql:host={$dbHost};port={$dbPort};dbname={$dbName};charset=utf8mb4";
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];
    $pdo = new PDO($dsn, $dbUser, $dbPass, $options);
    
    // Ensure transactions table columns are wide enough for referral types
    try {
        $pdo->exec("ALTER TABLE transactions MODIFY COLUMN type VARCHAR(50) NOT NULL");
    } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE transactions MODIFY COLUMN reference_type VARCHAR(50) DEFAULT NULL");
    } catch (Exception $e) {}
    try {
        $pdo->exec("ALTER TABLE transactions MODIFY COLUMN reference_id VARCHAR(50) DEFAULT NULL");
    } catch (Exception $e) {}
} catch (PDOException $e) {
    header('Content-Type: application/json');
    http_response_code(500);
    error_log('[config] DB connection failed: ' . $e->getMessage());
    echo json_encode(['success' => false, 'error' => 'Database connection failed']);
    exit;
}

// Global configurations
$botTokens = [];
$rawTokens = getEnvVar('BOT_TOKENS');
if ($rawTokens) {
    $pairs = explode(',', $rawTokens);
    foreach ($pairs as $pair) {
        $trimmed = trim($pair);
        if (empty($trimmed)) continue;
        if (strpos($trimmed, ':') !== false) {
            $parts = explode(':', $trimmed);
            $botId = trim($parts[0]);
            $botTokens[$botId] = $trimmed;
        }
    }
}

$botToken = getEnvVar('BOT_TOKEN');
if ($botToken && strpos($botToken, ':') !== false) {
    $parts = explode(':', $botToken);
    $primaryBotId = trim($parts[0]);
    if (!isset($botTokens[$primaryBotId])) {
        $botTokens[$primaryBotId] = $botToken;
    }
} else {
    $primaryBotId = $botTokens ? (string)array_key_first($botTokens) : null;
    $botToken = $primaryBotId ? $botTokens[$primaryBotId] : null;
}
if (empty($botTokens)) {
    error_log('[config] No BOT_TOKEN or BOT_TOKENS configured; all Telegram auth will fail');
}

$gopApiKey = getEnvVar('GODOFPANEL_API_KEY');
$chapaSecretKey = getEnvVar('CHAPA_SECRET_KEY');
$chapaBaseUrl = getEnvVar('CHAPA_BASE_URL', 'https://api.chapa.co/v1');
$siteUrl = getEnvVar('SITE_URL', 'https://paxyo.com');
$minDeposit = (int)(getEnvVar('MIN_DEPOSIT', 10));
$maxDeposit = (int)(getEnvVar('MAX_DEPOSIT', 100000));
$smsApiKey = getEnvVar('SMS_API_KEY');
$smsApiUrl = 'https://smsethiopia.com/api/sms/send';

// Helper for HTTP requests (replacing fetch)
function curlRequest($method, $url, $headers = [], $body = null, $timeout = 30) {
    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, $timeout);
    
    if (strtoupper($method) === 'POST') {
        curl_setopt($ch, CURLOPT_POST, true);
        if ($body) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, is_array($body) ? http_build_query($body) : $body);
        }
    } elseif (strtoupper($method) === 'GET' && $body) {
        $url .= (strpos($url, '?') === false ? '?' : '&') . http_build_query($body);
        curl_setopt($ch, CURLOPT_URL, $url);
    }
    
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);
    curl_close($ch);
    
    return [
        'code' => $httpCode,
        'body' => $response,
        'error' => $error
    ];
}
