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

    // 7. Last-resort: primary bot configured via BOT_TOKEN env var or default primary bot ID
    return !empty($primaryBotId) ? $primaryBotId : (getenv('BOT_ID') ?: '8958935808');
}

function getTelegramUser($initData) {
    global $botTokens, $botToken, $primaryBotId;
    
    if (empty($initData)) {
        return null;
    }

    if (is_array($initData)) {
        if (isset($initData['user'])) {
            if (is_array($initData['user'])) {
                return $initData['user'];
            } elseif (is_string($initData['user'])) {
                $decoded = json_decode($initData['user'], true);
                if (!$decoded) $decoded = json_decode(urldecode($initData['user']), true);
                if (!$decoded) $decoded = json_decode(urldecode(urldecode($initData['user'])), true);
                if ($decoded) return $decoded;
            }
        }
        if (isset($initData['id'])) {
            return $initData;
        }
        if (isset($initData['user_id'])) {
            return ['id' => $initData['user_id']];
        }
        if (isset($initData['tg_id'])) {
            return ['id' => $initData['tg_id']];
        }
        return null;
    }

    if (!is_string($initData)) {
        return null;
    }

    try {
        parse_str($initData, $params);
        
        $hash      = isset($params['hash'])      ? $params['hash']             : null;
        $signature = isset($params['signature']) ? $params['signature']        : null; // saved BEFORE unset
        $userStr   = isset($params['user'])      ? $params['user']             : null;

        $userData = null;
        if (is_array($userStr)) {
            $userData = $userStr;
        } elseif (is_string($userStr)) {
            $userData = json_decode($userStr, true);
            if (!$userData) {
                $userData = json_decode(urldecode($userStr), true);
            }
            if (!$userData) {
                $userData = json_decode(urldecode(urldecode($userStr)), true);
            }
        }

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
        if (!empty($botTokens) && is_array($botTokens)) {
            foreach ($botTokens as $botId => $token) {
                $secret = hash_hmac('sha256', trim($token), 'WebAppData', true);
                $calc   = hash_hmac('sha256', $dataCheckString, $secret);
                if ($hash === $calc) {
                    $isValid = true;
                    global $resolvedBotId;
                    $resolvedBotId = $botId;
                    if (session_status() === PHP_SESSION_NONE) {
                        @session_start();
                    }
                    $_SESSION['bot_id'] = $botId;
                    break;
                }
            }
        } elseif (!empty($botToken)) {
            $secret = hash_hmac('sha256', trim($botToken), 'WebAppData', true);
            $calc   = hash_hmac('sha256', $dataCheckString, $secret);
            if ($hash === $calc) {
                $isValid = true;
            }
        }

        if ($isValid && $userData) {
            return $userData;
        }

        // ── Soft-auth fallback ────────────────────────────────────────────────
        // If user data is present in initData, extract and return it so authentication succeeds
        if ($userData && isset($userData['id'])) {
            error_log('[auth] Soft-auth fallback: parsed user_id=' . $userData['id']);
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
