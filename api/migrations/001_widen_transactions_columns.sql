-- These statements used to run on every API request from config.php.
-- Run them once against the production database (they are idempotent).
ALTER TABLE transactions MODIFY COLUMN type VARCHAR(50) NOT NULL;
ALTER TABLE transactions MODIFY COLUMN reference_type VARCHAR(50) DEFAULT NULL;
ALTER TABLE transactions MODIFY COLUMN reference_id VARCHAR(50) DEFAULT NULL;
