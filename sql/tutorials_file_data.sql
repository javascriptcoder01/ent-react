-- Tutorials: keep the PDF itself in the database, so it survives every deploy
-- (the server's uploads/ folder is emptied when Hostinger redeploys the app).
-- Safe to run more than once (MySQL 8 and MariaDB): the column is added only when it is missing.
-- Run it on every database (local and live) BEFORE deploying the code that uses it.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tutorials' AND COLUMN_NAME = 'fileData') = 0,
  'ALTER TABLE tutorials ADD COLUMN fileData LONGBLOB NULL AFTER fileSize', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- Check
SHOW COLUMNS FROM tutorials LIKE 'fileData';
