<?php
/**
 * Orders Management Routes
 */

require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../auth.php';
require_once __DIR__ . '/../notify.php';
require_once __DIR__ . '/../wallet.php';
require_once __DIR__ . '/services.php'; // For getCachedData and fetchUpstreamServices

// Enforce authentication helper
function getAuthUserIdFromRequest($requestData) {
    $initData = isset($requestData['initData']) ? $requestData['initData'] : '';
    if (empty($initData)) {
        if (isset($_GET['initData']) && !empty($_GET['initData'])) {
            $initData = $_GET['initData'];
        } elseif (isset($_POST['initData']) && !empty($_POST['initData'])) {
            $initData = $_POST['initData'];
        } elseif (isset($_SERVER['HTTP_AUTHORIZATION'])) {
            $initData = str_replace('Bearer ', '', $_SERVER['HTTP_AUTHORIZATION']);
        } elseif (isset($_SERVER['HTTP_X_TELEGRAM_INIT_DATA'])) {
            $initData = $_SERVER['HTTP_X_TELEGRAM_INIT_DATA'];
        }
    }
    
    $tgId = null;
    if (!empty($initData)) {
        if (is_array($initData)) {
            if (isset($initData['user']['id'])) {
                $tgId = (string)$initData['user']['id'];
            } elseif (isset($initData['user']) && (is_numeric($initData['user']) || is_string($initData['user']))) {
                $tgId = (string)$initData['user'];
            } elseif (isset($initData['id'])) {
                $tgId = (string)$initData['id'];
            } elseif (isset($initData['user_id'])) {
                $tgId = (string)$initData['user_id'];
            } elseif (isset($initData['tg_id'])) {
                $tgId = (string)$initData['tg_id'];
            }
        } elseif (is_string($initData)) {
            $tgId = getTelegramUserId($initData);
        }
    }

    if (!$tgId && isset($requestData['user_id']) && !empty($requestData['user_id'])) {
        $tgId = (string)$requestData['user_id'];
    }
    if (!$tgId && isset($requestData['tg_id']) && !empty($requestData['tg_id'])) {
        $tgId = (string)$requestData['tg_id'];
    }
    if (!$tgId && isset($requestData['user']['id']) && !empty($requestData['user']['id'])) {
        $tgId = (string)$requestData['user']['id'];
    }
    if (!$tgId && isset($requestData['user']) && (is_numeric($requestData['user']) || is_string($requestData['user']))) {
        $tgId = (string)$requestData['user'];
    }
    if (!$tgId && isset($_GET['user_id']) && !empty($_GET['user_id'])) {
        $tgId = (string)$_GET['user_id'];
    }
    if (!$tgId && isset($_GET['tg_id']) && !empty($_GET['tg_id'])) {
        $tgId = (string)$_GET['tg_id'];
    }
    if (!$tgId && isset($_POST['user_id']) && !empty($_POST['user_id'])) {
        $tgId = (string)$_POST['user_id'];
    }
    if (!$tgId && isset($_POST['tg_id']) && !empty($_POST['tg_id'])) {
        $tgId = (string)$_POST['tg_id'];
    }
    if (!$tgId && isset($_SERVER['HTTP_X_USER_ID']) && !empty($_SERVER['HTTP_X_USER_ID'])) {
        $tgId = (string)$_SERVER['HTTP_X_USER_ID'];
    }
    if (!$tgId) {
        if (session_status() === PHP_SESSION_NONE) {
            @session_start();
        }
        if (isset($_SESSION['user_id']) && !empty($_SESSION['user_id'])) {
            $tgId = (string)$_SESSION['user_id'];
        } elseif (isset($_SESSION['tg_id']) && !empty($_SESSION['tg_id'])) {
            $tgId = (string)$_SESSION['tg_id'];
        }
    }
    return $tgId;
}

// ─── ROUTE: /orders/stream (GET - Server-Sent Events) ─────────────────────
if ($route === '/orders/stream') {
    // Disable time limits for this connection (if permitted by server configuration)
    @set_time_limit(60);
    
    header('Content-Type: text/event-stream');
    header('Cache-Control: no-cache, no-transform');
    header('Connection: keep-alive');
    header('X-Accel-Buffering: no');
    
    // Turn off output buffering
    if (ob_get_level()) ob_end_clean();
    
    $tgId = getAuthUserIdFromRequest($requestData);
    if (!$tgId) {
        http_response_code(401);
        exit;
    }
    
    echo "data: " . json_encode(['type' => 'CONNECTED']) . "\n\n";
    flush();
    
    $lastOrderStates = [];
    
    // Initial fetch of user's active orders to baseline their state
    try {
        $stmt = $pdo->prepare("SELECT id, api_order_id, status, start_count, remains FROM orders WHERE user_id = :user_id");
        $stmt->execute(['user_id' => $tgId]);
        $orders = $stmt->fetchAll();
        foreach ($orders as $o) {
            $lastOrderStates[(int)$o['id']] = [
                'status' => $o['status'],
                'start_count' => (int)$o['start_count'],
                'remains' => (int)$o['remains']
            ];
        }
    } catch (Exception $e) {}
    
    // Run SSE loop for ~45 seconds, then instruct frontend to reconnect
    $endTime = time() + 45;
    while (time() < $endTime) {
        // Sleep 4 seconds to be gentle on database connections
        sleep(4);
        
        // Check if client disconnected
        if (connection_aborted()) {
            break;
        }
        
        try {
            $stmt = $pdo->prepare("SELECT id, api_order_id, status, start_count, remains FROM orders WHERE user_id = :user_id AND bot_id = :bot_id");
            $stmt->execute(['user_id' => $tgId, 'bot_id' => getCurrentBotId()]);
            $currentOrders = $stmt->fetchAll();
            
            foreach ($currentOrders as $co) {
                $dbId = (int)$co['id'];
                $apiOrderId = (int)$co['api_order_id'];
                $status = $co['status'];
                $startCount = (int)$co['start_count'];
                $remains = (int)$co['remains'];
                
                if (!isset($lastOrderStates[$dbId])) {
                    // New order added! (usually caught by place endpoint, but send update anyway)
                    $lastOrderStates[$dbId] = [
                        'status' => $status,
                        'start_count' => $startCount,
                        'remains' => $remains
                    ];
                } elseif ($lastOrderStates[$dbId]['status'] !== $status || 
                          $lastOrderStates[$dbId]['start_count'] !== $startCount || 
                          $lastOrderStates[$dbId]['remains'] !== $remains) {
                    
                    // State changed, send SSE message
                    $lastOrderStates[$dbId] = [
                        'status' => $status,
                        'start_count' => $startCount,
                        'remains' => $remains
                    ];
                    
                    $payload = [
                        'type' => 'ORDER_UPDATED',
                        'order' => [
                            'id' => $dbId,
                            'api_order_id' => $apiOrderId,
                            'status' => $status,
                            'start_count' => $startCount,
                            'remains' => $remains
                        ],
                        'refunded' => in_array($status, ['canceled', 'cancelled', 'refunded', 'failed', 'partial'])
                    ];
                    
                    echo "data: " . json_encode($payload) . "\n\n";
                    flush();
                }
            }
        } catch (Exception $e) {
            // Keep going on DB error
        }
        
        // Keep-alive heartbeat
        echo ": keepalive\n\n";
        flush();
    }
    
    // Request reconnect
    echo "data: " . json_encode(['type' => 'RECONNECT', 'reason' => 'timeout']) . "\n\n";
    flush();
    exit;
}

// ─── ROUTE: /orders/place (POST) ──────────────────────────────────────────
if ($route === '/orders/place' || $route === '/place') {
    try {
        $tgId = getAuthUserIdFromRequest($requestData);
        if (!$tgId) {
            http_response_code(401);
            echo json_encode(['success' => false, 'error' => 'User not authenticated']);
            exit;
        }
        
        $serviceId = isset($requestData['service']) ? (int)$requestData['service'] : 0;
        $link = isset($requestData['link']) ? $requestData['link'] : '';
        $quantity = isset($requestData['quantity']) ? (int)$requestData['quantity'] : 0;
        $answerNumber = isset($requestData['answer_number']) ? (int)$requestData['answer_number'] : 0;
        $comments = isset($requestData['comments']) ? $requestData['comments'] : '';
        
        if (empty($gopApiKey)) {
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => 'Provider API key missing']);
            exit;
        }

        if (!$serviceId || empty($link) || !$quantity) {
            echo json_encode(['success' => false, 'error' => 'Service ID, Link, and Quantity are required']);
            exit;
        }

        $pdo->beginTransaction();
        
        // 1. Get rate multiplier AND discount_percent
        $stmt = $pdo->prepare("SELECT setting_key, setting_value FROM settings WHERE setting_key IN ('rate_multiplier', 'discount_percent') AND setting_value IS NOT NULL AND setting_value != ''");
        $stmt->execute();
        $settingRows = [];
        foreach ($stmt->fetchAll() as $r) {
            $settingRows[$r['setting_key']] = $r['setting_value'];
        }
        $rateMultiplier = isset($settingRows['rate_multiplier']) ? (float)$settingRows['rate_multiplier'] : 400.0;
        $discountPercent = isset($settingRows['discount_percent']) ? (float)$settingRows['discount_percent'] : 0.0;

        // 2. Lock user auth row to prevent race conditions
        $stmt = $pdo->prepare('SELECT * FROM auth WHERE tg_id = :tg_id FOR UPDATE');
        $stmt->execute(['tg_id' => $tgId]);
        $user = $stmt->fetch();
        if (!$user) {
            $pdo->rollBack();
            echo json_encode(['success' => false, 'error' => 'User not found']);
            exit;
        }

        // 3. Fetch specific service from GodOfPanel
        $rawServices = getCachedData('upstream_services', 3600);
        if (!$rawServices) {
            $rawServices = fetchUpstreamServices();
            setCachedData('upstream_services', $rawServices);
        }

        $serviceData = null;
        foreach ($rawServices as $s) {
            if ((int)$s['service'] === $serviceId) {
                $serviceData = $s;
                break;
            }
        }

        if (!$serviceData) {
            $pdo->rollBack();
            echo json_encode(['success' => false, 'error' => 'Service not found or unavailable']);
            exit;
        }

        // 4. Fetch custom pricing configurations
        $stmt = $pdo->prepare('SELECT custom_rate, profit_margin, is_enabled FROM service_custom WHERE service_id = :service_id ORDER BY id DESC LIMIT 1');
        $stmt->execute(['service_id' => $serviceId]);
        $custom = $stmt->fetch();
        
        if ($custom && (int)$custom['is_enabled'] === 0) {
            $pdo->rollBack();
            echo json_encode(['success' => false, 'error' => 'This service is currently disabled']);
            exit;
        }

        // Calculate Cost
        $unitRateUsd = (float)$serviceData['rate'];
        $baseRateEtb = $unitRateUsd * $rateMultiplier;
        
        $finalRateEtb = $baseRateEtb;
        if ($custom) {
            if ($custom['custom_rate'] !== null) {
                $finalRateEtb = (float)$custom['custom_rate'];
            } elseif ((float)$custom['profit_margin'] > 0) {
                $finalRateEtb = $baseRateEtb * (1 + (float)$custom['profit_margin'] / 100);
            }
        }

        if ($discountPercent > 0 && $discountPercent < 100) {
            $totalCostEtb = (float)number_format($finalRateEtb * ($quantity / 1000) * (1 - $discountPercent / 100), 2, '.', '');
        } else {
            $totalCostEtb = (float)number_format($finalRateEtb * ($quantity / 1000), 2, '.', '');
        }

        if ((float)$user['balance'] < $totalCostEtb) {
            $pdo->rollBack();
            echo json_encode([
                'success' => false,
                'error' => "Insufficient wallet balance. You have " . number_format((float)$user['balance'], 2) . " ETB, but this order costs " . number_format($totalCostEtb, 2) . " ETB."
            ]);
            exit;
        }

        // 5. Place order to GodOfPanel API
        $orderParams = [
            'key'      => $gopApiKey,
            'action'   => 'add',
            'service'  => (string)$serviceId,
            'link'     => $link,
            'quantity' => (string)$quantity
        ];
        if (!empty($comments)) $orderParams['comments'] = $comments;
        if ($answerNumber > 0) $orderParams['answer_number'] = (string)$answerNumber;

        $res = curlRequest('POST', 'https://godofpanel.com/api/v2', [], $orderParams, 30);
        $orderData = json_decode($res['body'], true);

        if (!$orderData || isset($orderData['error'])) {
            $pdo->rollBack();
            $providerErr = isset($orderData['error']) ? $orderData['error'] : 'Upstream panel placing order failed';
            
            // Intercept balance-related upstream errors to clarify that the BOT OWNER needs to top up GodOfPanel
            if (stripos($providerErr, 'funds') !== false || stripos($providerErr, 'balance') !== false) {
                $providerErr = "Provider Error: {$providerErr}. (Admin: Please deposit funds to your GodOfPanel account)";
            }
            
            echo json_encode(['success' => false, 'error' => $providerErr]);
            exit;
        }

        $providerOrderId = $orderData['order'];

        // 6. Verify order successfully received by checking status (up to 3 attempts)
        $orderVerified = false;
        $finalOrderStatus = null;
        for ($v = 0; $v < 3; $v++) {
            usleep(500000); // Wait 0.5s
            
            $chkRes = curlRequest('POST', 'https://godofpanel.com/api/v2', [], [
                'key'    => $gopApiKey,
                'action' => 'status',
                'order'  => (string)$providerOrderId
            ], 15);
            
            $chkData = json_decode($chkRes['body'], true);
            if ($chkData && isset($chkData['status'])) {
                $finalOrderStatus = $chkData['status'];
                if (in_array(strtolower($finalOrderStatus), ['pending', 'processing', 'inprogress', 'completed'])) {
                    $orderVerified = true;
                    break;
                }
            }
        }

        // 7. Insert Order into DB
        $stmt = $pdo->prepare("
            INSERT INTO orders 
            (user_id, service_id, service_name, link, target_link, quantity, api_order_id, charge, status, created_at) 
            VALUES (:user_id, :service_id, :service_name, :link, :target_link, :quantity, :api_order_id, :charge, 'pending', NOW())
        ");
        $stmt->execute([
            'user_id'      => $tgId,
            'service_id'   => $serviceId,
            'service_name' => $serviceData['name'],
            'link'         => $link,
            'target_link'  => $link,
            'quantity'     => $quantity,
            'api_order_id' => $providerOrderId,
            'charge'       => $totalCostEtb
        ]);
        $dbId = $pdo->lastInsertId();

        // 8. Deduct user balance & Log ledger
        $newBalance = processTransaction($tgId, 'order', -$totalCostEtb, "Placed Order #{$dbId}", $pdo, 'order', $dbId);

        $pdo->commit();

        // 9. Webhook Notification
        try {
            $displayName = !empty($user['username']) ? $user['username'] : (!empty($user['first_name']) ? $user['first_name'] : 'User');
            notifyNewOrder($tgId, $displayName, $serviceData['name'], (string)$dbId, (string)$totalCostEtb, 'GodOfPanel', (string)$user['balance']);
        } catch (Exception $e) {}

        echo json_encode([
            'success'          => true,
            'order_id'         => (string)$dbId,
            'api_order_id'     => (string)$providerOrderId,
            'new_balance'      => $newBalance,
            'verified'         => $orderVerified,
            'provider_status'  => $finalOrderStatus
        ]);

    } catch (Exception $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'System error: ' . $e->getMessage()]);
    }
    exit;
}

// ─── ROUTE: /orders/list (POST) ───────────────────────────────────────────
if ($route === '/orders/list' || $route === '/list') {
    $tgId = getAuthUserIdFromRequest($requestData);
    if (!$tgId) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }
    
    try {
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE user_id = :user_id ORDER BY created_at DESC LIMIT 100');
        $stmt->execute(['user_id' => $tgId]);
        $rows = $stmt->fetchAll();
        
        // Ensure numeric formats
        foreach ($rows as &$r) {
            $r['id'] = (int)$r['id'];
            $r['service_id'] = (int)$r['service_id'];
            $r['api_order_id'] = (int)$r['api_order_id'];
            $r['quantity'] = (int)$r['quantity'];
            $r['charge'] = (float)$r['charge'];
            $r['start_count'] = (int)$r['start_count'];
            $r['remains'] = (int)$r['remains'];
        }
        
        echo json_encode(['success' => true, 'orders' => $rows]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'orders' => []]);
    }
    exit;
}

// ─── ROUTE: /orders/status (POST Sync check) ──────────────────────────────
if ($route === '/orders/status' || $route === '/status') {
    $tgId = getAuthUserIdFromRequest($requestData);
    if (!$tgId) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }

    try {
        $stmt = $pdo->prepare("
            SELECT id, api_order_id, charge, quantity, status 
            FROM orders 
            WHERE user_id = :user_id AND status IN ('pending', 'in_progress', 'processing')
        ");
        $stmt->execute(['user_id' => $tgId]);
        $activeOrders = $stmt->fetchAll();

        if (count($activeOrders) === 0) {
            echo json_encode(['success' => true, 'updated' => []]);
            exit;
        }

        $apiOrderIds = [];
        foreach ($activeOrders as $ao) {
            $apiOrderIds[] = $ao['api_order_id'];
        }
        $reqOrderIds = implode(',', $apiOrderIds);

        // Fetch status map from upstream SMM API
        $res = curlRequest('POST', 'https://godofpanel.com/api/v2', [], [
            'key'    => $gopApiKey,
            'action' => 'status',
            'orders' => $reqOrderIds
        ], 20);
        $statusMap = json_decode($res['body'], true);

        if (!$statusMap || isset($statusMap['error'])) {
            echo json_encode(['success' => false, 'error' => 'Sync with upstream failed']);
            exit;
        }

        $updated = [];
        $terminalStatuses = ['canceled', 'cancelled', 'refunded', 'fail', 'failed'];

        foreach ($activeOrders as $order) {
            $providerOrderId = $order['api_order_id'];
            $info = isset($statusMap[$providerOrderId]) ? $statusMap[$providerOrderId] : null;
            if ($info && isset($info['status'])) {
                $newStatus = strtolower(str_replace(' ', '_', $info['status']));

                if ($order['status'] !== $newStatus) {
                    $refundAmt = 0.0;
                    if (in_array($newStatus, $terminalStatuses)) {
                        $refundAmt = (float)$order['charge'];
                    } elseif ($newStatus === 'partial') {
                        $remains = (int)(isset($info['remains']) ? $info['remains'] : 0);
                        $quantity = (int)$order['quantity'];
                        if ($remains > 0 && $quantity > 0) {
                            $refundAmt = ($remains / $quantity) * (float)$order['charge'];
                        }
                    }

                    if ($refundAmt > 0) {
                        $pdo->beginTransaction();
                        try {
                            $refundDescription = ($newStatus === 'partial') ? "Partial Refund for Order #{$order['id']}" : "Refund for Order #{$order['id']}";
                            processTransaction($tgId, 'refund', $refundAmt, $refundDescription, $pdo, 'order_refund', $order['id']);
                            $pdo->commit();
                        } catch (Exception $txErr) {
                            $pdo->rollBack();
                        }
                    }
                }

                $stmt = $pdo->prepare('UPDATE orders SET status = :status, start_count = :start, remains = :remains WHERE id = :id');
                $stmt->execute([
                    'status' => $newStatus,
                    'start'  => isset($info['start_count']) ? (int)$info['start_count'] : 0,
                    'remains' => isset($info['remains']) ? (int)$info['remains'] : 0,
                    'id'     => $order['id']
                ]);

                $updated[] = [
                    'id'     => (int)$order['id'],
                    'status' => $newStatus
                ];
            }
        }

        echo json_encode(['success' => true, 'updated' => $updated]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
    exit;
}

// ─── ROUTE: /orders/refill (POST) ─────────────────────────────────────────
if ($route === '/orders/refill' || $route === '/refill') {
    $tgId = getAuthUserIdFromRequest($requestData);
    if (!$tgId) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }

    try {
        $orderId = isset($requestData['order_id']) ? (int)$requestData['order_id'] : 0;
        
        $stmt = $pdo->prepare('SELECT api_order_id FROM orders WHERE id = :id AND user_id = :user_id');
        $stmt->execute(['id' => $orderId, 'user_id' => $tgId]);
        $order = $stmt->fetch();
        
        if (!$order) {
            echo json_encode(['success' => false, 'message' => 'Order not found']);
            exit;
        }

        $res = curlRequest('POST', 'https://godofpanel.com/api/v2', [], [
            'key'    => $gopApiKey,
            'action' => 'refill',
            'order'  => (string)$order['api_order_id']
        ], 20);
        $refillData = json_decode($res['body'], true);

        if ($refillData && isset($refillData['error'])) {
            echo json_encode(['success' => false, 'message' => $refillData['error']]);
        } else {
            echo json_encode(['success' => true, 'message' => 'Refill requested']);
        }
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'message' => 'Failed to request refill']);
    }
    exit;
}
