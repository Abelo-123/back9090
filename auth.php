<?php
/**
 * Telegram Mini App initData validation.
 * Spec: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */

require_once __DIR__ . '/config.php';

// Bot ID whose token produced a valid signature for this request.
$resolvedBotId = null;

// Per-request cache so repeated calls don't re-run HMAC.
$verifiedTelegramUser = false;

function getCurrentBotId($requestBotId = null) {
    global $primaryBotId, $resolvedBotId, $requestData;

    if ($requestBotId) {
        return $requestBotId;
    }
    // A verified signature is ground truth for which bot opened the app.
    if (!empty($resolvedBotId)) {
        return $resolvedBotId;
    }
    if (!empty($requestData['bot_id'])) {
        return $requestData['bot_id'];
    }
    if (!empty($_SERVER['HTTP_X_BOT_ID'])) {
        return $_SERVER['HTTP_X_BOT_ID'];
    }
    return $primaryBotId;
}

function getAuthorizationHeader() {
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) return $_SERVER['HTTP_AUTHORIZATION'];
    if (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) return $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $name => $value) {
            if (strcasecmp($name, 'Authorization') === 0) return $value;
        }
    }
    return null;
}

/**
 * Raw initData for this request: `Authorization: tma <raw>` header first,
 * then the legacy `initData` body/query field (kept until all clients send the header).
 */
function getRequestInitData($fallback = null) {
    $header = getAuthorizationHeader();
    if ($header && stripos($header, 'tma ') === 0) {
        return trim(substr($header, 4));
    }
    return is_string($fallback) ? $fallback : null;
}

/**
 * Returns the Telegram user array only if initData carries a valid signature
 * from one of our bots and is not expired. Otherwise null.
 */
function getTelegramUser($initData = null) {
    global $botTokens, $resolvedBotId, $verifiedTelegramUser;

    if ($verifiedTelegramUser !== false) {
        return $verifiedTelegramUser;
    }

    $raw = getRequestInitData($initData);
    $verifiedTelegramUser = validateInitData($raw, $botTokens, $resolvedBotId);
    return $verifiedTelegramUser;
}

function validateInitData($raw, $botTokens, &$resolvedBotId) {
    if (!is_string($raw) || $raw === '' || empty($botTokens) || !is_array($botTokens)) {
        return null;
    }

    parse_str($raw, $params);
    $hash = isset($params['hash']) && is_string($params['hash']) ? $params['hash'] : null;
    if (!$hash) {
        return null;
    }

    $maxAge = (int)getEnvVar('INIT_DATA_MAX_AGE', 86400);
    $authDate = isset($params['auth_date']) ? (int)$params['auth_date'] : 0;
    if ($authDate <= 0 || (time() - $authDate) > $maxAge) {
        return null;
    }

    unset($params['hash']);
    ksort($params);
    foreach ($params as $val) {
        if (!is_string($val)) return null;
    }
    $buildCheckString = function ($p) {
        $pairs = [];
        foreach ($p as $key => $val) $pairs[] = "{$key}={$val}";
        return implode("\n", $pairs);
    };
    // Spec excludes only `hash`; some clients' hashes were computed without `signature` too.
    $checkStrings = [$buildCheckString($params)];
    if (isset($params['signature'])) {
        $withoutSig = $params;
        unset($withoutSig['signature']);
        $checkStrings[] = $buildCheckString($withoutSig);
    }

    $matchedBotId = null;
    foreach ($botTokens as $botId => $token) {
        $secret = hash_hmac('sha256', trim($token), 'WebAppData', true);
        foreach ($checkStrings as $dcs) {
            if (hash_equals(hash_hmac('sha256', $dcs, $secret), $hash)) {
                $matchedBotId = (string)$botId;
                break 2;
            }
        }
    }
    if ($matchedBotId === null) {
        return null;
    }

    $user = isset($params['user']) ? json_decode($params['user'], true) : null;
    if (!is_array($user) || empty($user['id'])) {
        return null;
    }

    $resolvedBotId = $matchedBotId;
    return $user;
}

function getTelegramUserId($initData = null) {
    $user = getTelegramUser($initData);
    return $user && isset($user['id']) ? (string)$user['id'] : null;
}

/** Sends 401 and stops when the request has no valid Telegram user. */
function requireTelegramUserId($initData = null) {
    $tgId = getTelegramUserId($initData);
    if (!$tgId) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Unauthorized']);
        exit;
    }
    return $tgId;
}
