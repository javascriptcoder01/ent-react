-- WhatsApp campaign: gap between two messages, in milliseconds.
-- 0 = old behaviour (numbers go out in batches of 200, one batch per refresh of the Campaign List page).
-- Safe to run more than once (MySQL 8 and MariaDB): the column is added only when it is missing.
-- Run it on every database (local and live) BEFORE deploying the code that uses it.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'wa_campaigns' AND COLUMN_NAME = 'delayMs') = 0,
  'ALTER TABLE wa_campaigns ADD COLUMN delayMs INT NOT NULL DEFAULT 0 AFTER headerUrl', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- Check
SHOW COLUMNS FROM wa_campaigns LIKE 'delayMs';
