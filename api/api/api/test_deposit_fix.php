<?php
/**
 * Diagnostic Verification Script for Deposit Balance Increments
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/wallet.php';

header('Content-Type: application/json');

$testTgId = 'test_user_' . time();
$testBotId = '8958935808';
$testAmount = 50.00;
$testTxRef = 'DEP-TEST-VERIFY-' . time();

$results = [
    'step1_create_user' => false,
    'step2_create_deposit' => false,
    'step3_process_transaction' => false,
    'step4_verify_balance' => false,
    'details' => []
];

try {
    // Step 1: Insert initial auth user with 0 balance
    $stmt = $pdo->prepare("
        INSERT INTO auth (tg_id, bot_id, username, first_name, last_name, balance, auth_provider, last_login, referral_code)
        VALUES (:tg_id, :bot_id, 'testuser', 'Test', 'User', 10.00, 'telegram', NOW(), :ref_code)
    ");
    $refCode = 'REF' . strtoupper(substr(md5(time()), 0, 6));
    $stmt->execute([
        'tg_id' => $testTgId,
        'bot_id' => $testBotId,
        'ref_code' => $refCode
    ]);
    $results['step1_create_user'] = true;
    $results['details']['initial_balance'] = 10.00;

    // Step 2: Create pending deposit
    $stmt = $pdo->prepare("
        INSERT INTO deposits (user_id, bot_id, amount, tx_ref, status, reference_id)
        VALUES (:user_id, :bot_id, :amount, :tx_ref, 'pending', :reference_id)
    ");
    $stmt->execute([
        'user_id' => $testTgId,
        'bot_id' => $testBotId,
        'amount' => $testAmount,
        'tx_ref' => $testTxRef,
        'reference_id' => $testTxRef
    ]);
    $depositId = $pdo->lastInsertId();
    $results['step2_create_deposit'] = true;
    $results['details']['deposit_id'] = (int)$depositId;

    // Step 3: Process transaction with explicit bot_id
    $pdo->beginTransaction();
    $stmt = $pdo->prepare("UPDATE deposits SET status = 'success', completed_at = NOW() WHERE id = :id AND bot_id = :bot_id");
    $stmt->execute(['id' => $depositId, 'bot_id' => $testBotId]);

    $newBalance = processTransaction(
        (string)$testTgId,
        'deposit',
        $testAmount,
        "Test Chapa Deposit - {$testTxRef}",
        $pdo,
        'deposit',
        (int)$depositId,
        $testBotId
    );
    $pdo->commit();
    $results['step3_process_transaction'] = true;
    $results['details']['returned_new_balance'] = $newBalance;

    // Step 4: Direct DB verify balance
    $stmt = $pdo->prepare("SELECT balance FROM auth WHERE tg_id = :tg_id AND bot_id = :bot_id");
    $stmt->execute(['tg_id' => $testTgId, 'bot_id' => $testBotId]);
    $userRow = $stmt->fetch();
    $actualDbBalance = $userRow ? (float)$userRow['balance'] : 0.0;
    
    $results['details']['db_actual_balance'] = $actualDbBalance;
    $results['step4_verify_balance'] = (abs($actualDbBalance - 60.00) < 0.01);

    // Clean up test data
    $pdo->exec("DELETE FROM transactions WHERE user_id = '{$testTgId}'");
    $pdo->exec("DELETE FROM deposits WHERE id = {$depositId}");
    $pdo->exec("DELETE FROM auth WHERE tg_id = '{$testTgId}'");

    echo json_encode([
        'success' => $results['step4_verify_balance'],
        'results' => $results
    ], JSON_PRETTY_PRINT);

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage(),
        'results' => $results
    ], JSON_PRETTY_PRINT);
}
