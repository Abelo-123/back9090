<?php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/notify.php';
require_once __DIR__ . '/wallet.php';

$tgId = '5928771903';

try {
    $stmt = $pdo->prepare("
        SELECT id, api_order_id, charge, quantity, status 
        FROM orders 
        WHERE user_id = :user_id AND status IN ('pending', 'in_progress', 'processing')
    ");
    $stmt->execute(['user_id' => $tgId]);
    $activeOrders = $stmt->fetchAll();
    echo "Found " . count($activeOrders) . " active orders\n";

    foreach ($activeOrders as $order) {
        echo "Order ID: {$order['id']}, API Order ID: {$order['api_order_id']}\n";
    }
} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
    echo $e->getTraceAsString() . "\n";
}
