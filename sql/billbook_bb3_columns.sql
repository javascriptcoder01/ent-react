-- Bill Book BB3: bill number, linked lead and payment date on bill_entries.
-- Safe to run more than once (MySQL 8 and MariaDB): each column / index is added only when it is missing.
-- Run it on every database (local and live) BEFORE deploying the BB3 code.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bill_entries' AND COLUMN_NAME = 'bill_no') = 0,
  'ALTER TABLE bill_entries ADD COLUMN bill_no VARCHAR(100) NULL AFTER party_name', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bill_entries' AND COLUMN_NAME = 'lead_id') = 0,
  'ALTER TABLE bill_entries ADD COLUMN lead_id INT NULL AFTER bill_no', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bill_entries' AND COLUMN_NAME = 'payment_date') = 0,
  'ALTER TABLE bill_entries ADD COLUMN payment_date DATE NULL AFTER payment_status', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bill_entries' AND INDEX_NAME = 'idx_bill_entry_lead') = 0,
  'ALTER TABLE bill_entries ADD INDEX idx_bill_entry_lead (app_id, lead_id)', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- Check
SHOW COLUMNS FROM bill_entries WHERE Field IN ('bill_no', 'lead_id', 'payment_date');
