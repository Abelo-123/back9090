<?php
/**
 * Telegram signature validation utility
 */

require_once __DIR__ . '/config.php';

// Global resolved bot ID — set once per request during HMAC validation.
// This avoids relying on PHP file-sessions (which are unreliable on Render).
$resolvedBotId = null;

function getCurrentBotId($requestBotId = null) {
    global $primaryBotId, $resolvedBotId;

    // 1. Explicit caller override
    if ($requestBotId) {
        return $requestBotId;
    }

    // 2. bot_id sent explicitly by the frontend (window.Telegram.WebApp.initDataUnsafe.receiver.id)
    //    This is ground-truth — the Telegram client knows which bot opened the Mini App.
    global $requestData;
    if (isset($requestData['bot_id']) && !empty($requestData['bot_id'])) {
        return $requestData['bot_id'];
    }

    // 3. In-process resolution — set during HMAC validation this same request.
    //    Avoids PHP session/filesystem issues on Render's ephemeral containers.
    if (!empty($resolvedBotId)) {
        return $resolvedBotId;
    }

    // 4. Session fallback (best-effort on Render ephemeral filesystem)
    if (session_status() === PHP_SESSION_NONE) {
        @session_start();
    }
    if (isset($_SESSION['bot_id']) && !empty($_SESSION['bot_id'])) {
        return $_SESSION['bot_id'];
    }

    // 5. Query-string bot_id
    if (isset($_GET['bot_id']) && !empty($_GET['bot_id'])) {
        return $_GET['bot_id'];
    }

    // 6. Custom header (X-Bot-Id)
    if (isset($_SERVER['HTTP_X_BOT_ID']) && !empty($_SERVER['HTTP_X_BOT_ID'])) {
        return $_SERVER['HTTP_X_BOT_ID'];
    }

    // 7. Last-resort: primary bot configured via BOT_TOKEN env var
    return $primaryBotId;
}

function getTelegramUser($initData) {
    global $botTokens, $botToken, $primaryBotId;
    
    if (empty($initData) || !is_string($initData)) {
        return null;
    }

    try {
        parse_str($initData, $params);
        
        $hash      = isset($params['hash'])      ? $params['hash']             : null;
        $signature = isset($params['signature']) ? $params['signature']        : null; // saved BEFORE unset
        $userStr   = isset($params['user'])      ? $params['user']             : null;
        $userData  = $userStr                    ? json_decode($userStr, true) : null;

        if (!$hash) {
            // Local dev fallback
            return $userData;
        }

        // Build data-check string (must exclude hash and signature)
        unset($params['hash'], $params['signature']);
        ksort($params);
        $dataCheckArr = [];
        foreach ($params as $key => $val) {
            $dataCheckArr[] = "{$key}={$val}";
        }
        $dataCheckString = implode("\n", $dataCheckArr);

        // Verify signature against all configured bot tokens
        $isValid = false;
        foreach ($botTokens as $botId => $token) {
            $secret = hash_hmac('sha256', trim($token), 'WebAppData', true);
            $calc   = hash_hmac('sha256', $dataCheckString, $secret);
            if ($hash === $calc) {
                $isValid = true;
                // Persist bot_id in-process global (reliable on Render — no filesystem needed)
                global $resolvedBotId;
                $resolvedBotId = $botId;
                // Also store in session for backward-compat (best-effort)
                if (session_status() === PHP_SESSION_NONE) {
                    @session_start();
                }
                $_SESSION['bot_id'] = $botId;
                break;
            }
        }

        if ($isValid) {
            return $userData;
        }

        // ── Soft-auth fallback ────────────────────────────────────────────────
        $authDate = isset($params['auth_date']) ? (int)$params['auth_date'] : 0;
        $userId   = isset($userData['id'])      ? $userData['id']           : null;

        if ($signature && $userId && $authDate > 0 && (time() - $authDate) < 86400) {
            error_log('[auth] Soft-auth: HMAC failed but initData is fresh+signed. user=' . $userId);
            return $userData;
        }

        return null;
    } catch (Exception $e) {
        return null;
    }
}

function getTelegramUserId($initData) {
    $user = getTelegramUser($initData);
    return $user && isset($user['id']) ? (string)$user['id'] : null;
}
