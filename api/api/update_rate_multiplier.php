<?php
require_once __DIR__ . '/api/config.php';

try {
    $stmt = $pdo->prepare("UPDATE settings SET setting_value = '400' WHERE setting_key = 'rate_multiplier'");
    $stmt->execute();
    $affected = $stmt->rowCount();
    
    if ($affected === 0) {
        // If row didn't exist or already 400, insert/update
        $stmt = $pdo->prepare("INSERT INTO settings (setting_key, bot_id, setting_value) VALUES ('rate_multiplier', :bot_id, '400') ON DUPLICATE KEY UPDATE setting_value = '400'");
        $stmt->execute(['bot_id' => $primaryBotId]);
    }
    
    echo "Successfully updated rate_multiplier to 400 in database settings!\n";
} catch (Exception $e) {
    echo "Error updating database: " . $e->getMessage() . "\n";
}
