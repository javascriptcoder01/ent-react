-- Run BEFORE restarting the server: the updated models reference these columns.
-- Take a backup first:  mysqldump -u <user> -p <database> leads clients > backup_leads_clients.sql
--
-- MySQL 8. Select your database first (USE ent;). Safe to run more than once: every change checks first.
-- Nothing is dropped or renamed. When a change is not needed, the statement runs "DO 0" (does nothing).

-- 1) Address of a lead's event (new table; timestamps are createdAt / updatedAt like the other sales tables).
CREATE TABLE IF NOT EXISTS lead_addresses (
  id          INT NOT NULL AUTO_INCREMENT,
  app_id      INT NOT NULL,
  venue       VARCHAR(255) NULL,
  address     VARCHAR(500) NULL,
  state       VARCHAR(5)   NULL,
  city        VARCHAR(255) NULL,
  postalCode  VARCHAR(10)  NULL,
  country     VARCHAR(60)  NOT NULL DEFAULT 'India',
  createdBy   VARCHAR(255) NULL,
  createdAt   DATETIME     NOT NULL,
  updatedAt   DATETIME     NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2) leads.address_id: link to lead_addresses.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'address_id') = 0,
  'ALTER TABLE leads ADD COLUMN address_id INT NULL', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 3) leads.people_count.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'people_count') = 0,
  'ALTER TABLE leads ADD COLUMN people_count INT NULL', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 4) leads.next_followup. Added as NULL when missing, because old rows have no value; the API still requires it.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'next_followup') = 0,
  'ALTER TABLE leads ADD COLUMN next_followup DATETIME NULL', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 5) leads.last_followup.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'last_followup') = 0,
  'ALTER TABLE leads ADD COLUMN last_followup DATETIME NULL', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 6) lead_source is no longer sent by Add Lead: allow NULL, same type as now.
SET @sql = (SELECT IF(COUNT(*) = 1, CONCAT('ALTER TABLE leads MODIFY lead_source ', MAX(COLUMN_TYPE), ' NULL'), 'DO 0')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'lead_source' AND IS_NULLABLE = 'NO');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 7) requirement is no longer sent by Add Lead: allow NULL, same type as now.
SET @sql = (SELECT IF(COUNT(*) = 1, CONCAT('ALTER TABLE leads MODIFY requirement ', MAX(COLUMN_TYPE), ' NULL'), 'DO 0')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'requirement' AND IS_NULLABLE = 'NO');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 8) A lead may have no state (unknown city): allow NULL, same type as now.
SET @sql = (SELECT IF(COUNT(*) = 1, CONCAT('ALTER TABLE leads MODIFY state ', MAX(COLUMN_TYPE), ' NULL'), 'DO 0')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'state' AND IS_NULLABLE = 'NO');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 9) Client columns used by the Lead Entry Form: add only the ones that are missing (all nullable).
SET @sql = (SELECT IF(COUNT(*) = 0, 'DO 0', CONCAT('ALTER TABLE clients ', GROUP_CONCAT(CONCAT('ADD COLUMN `', w.name, '` ', w.definition) SEPARATOR ', ')))
  FROM (
    SELECT 'clientType' AS name, 'ENUM(''individual'',''corporate'',''key-account'') NULL' AS definition
    UNION ALL SELECT 'registrationDate', 'DATE NULL'
    UNION ALL SELECT 'clientName', 'VARCHAR(255) NULL'
    UNION ALL SELECT 'phoneNumber', 'VARCHAR(255) NULL'
    UNION ALL SELECT 'email', 'VARCHAR(255) NULL'
    UNION ALL SELECT 'city', 'VARCHAR(255) NULL'
    UNION ALL SELECT 'state', 'VARCHAR(5) NULL'
    UNION ALL SELECT 'clientCategory', 'ENUM(''event'',''tour'',''both'') NULL'
    UNION ALL SELECT 'clientSource', 'ENUM(''website'',''referral'',''social-media'',''walk-in'',''exhibition'',''existing-client'',''other'') NULL'
    UNION ALL SELECT 'clientStatus', 'ENUM(''prospect'',''active'',''inactive'',''blacklisted'') NULL DEFAULT ''prospect'''
    UNION ALL SELECT 'priority', 'ENUM(''vip'',''high'',''medium'',''low'') NULL DEFAULT ''medium'''
    UNION ALL SELECT 'pocDetails', 'JSON NULL'
    UNION ALL SELECT 'internalNotes', 'TEXT NULL'
    UNION ALL SELECT 'createdBy', 'VARCHAR(255) NULL'
  ) AS w
  WHERE NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS c WHERE c.TABLE_SCHEMA = DATABASE() AND c.TABLE_NAME = 'clients' AND c.COLUMN_NAME = w.name));
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 10) Client ENUMs: add only missing values to the END of the current list, so no stored value is ever removed.
--     Current NULL / DEFAULT settings of each column are kept.

-- clientType
SET @type = (SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'clientType');
SET @add = (SELECT GROUP_CONCAT(QUOTE(v) SEPARATOR ',') FROM (SELECT 'individual' AS v UNION ALL SELECT 'corporate' UNION ALL SELECT 'key-account') AS w WHERE LOCATE(QUOTE(v), @type) = 0);
SET @sql = (SELECT IF(@add IS NULL OR DATA_TYPE <> 'enum', 'DO 0', CONCAT('ALTER TABLE clients MODIFY clientType ', LEFT(@type, CHAR_LENGTH(@type) - 1), ',', @add, ')', IF(IS_NULLABLE = 'NO', ' NOT NULL', ' NULL'), IF(COLUMN_DEFAULT IS NULL, '', CONCAT(' DEFAULT ', QUOTE(COLUMN_DEFAULT)))))
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'clientType');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- clientCategory
SET @type = (SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'clientCategory');
SET @add = (SELECT GROUP_CONCAT(QUOTE(v) SEPARATOR ',') FROM (SELECT 'event' AS v UNION ALL SELECT 'tour' UNION ALL SELECT 'both') AS w WHERE LOCATE(QUOTE(v), @type) = 0);
SET @sql = (SELECT IF(@add IS NULL OR DATA_TYPE <> 'enum', 'DO 0', CONCAT('ALTER TABLE clients MODIFY clientCategory ', LEFT(@type, CHAR_LENGTH(@type) - 1), ',', @add, ')', IF(IS_NULLABLE = 'NO', ' NOT NULL', ' NULL'), IF(COLUMN_DEFAULT IS NULL, '', CONCAT(' DEFAULT ', QUOTE(COLUMN_DEFAULT)))))
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'clientCategory');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- clientSource
SET @type = (SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'clientSource');
SET @add = (SELECT GROUP_CONCAT(QUOTE(v) SEPARATOR ',') FROM (SELECT 'website' AS v UNION ALL SELECT 'referral' UNION ALL SELECT 'social-media' UNION ALL SELECT 'walk-in' UNION ALL SELECT 'exhibition' UNION ALL SELECT 'existing-client' UNION ALL SELECT 'other') AS w WHERE LOCATE(QUOTE(v), @type) = 0);
SET @sql = (SELECT IF(@add IS NULL OR DATA_TYPE <> 'enum', 'DO 0', CONCAT('ALTER TABLE clients MODIFY clientSource ', LEFT(@type, CHAR_LENGTH(@type) - 1), ',', @add, ')', IF(IS_NULLABLE = 'NO', ' NOT NULL', ' NULL'), IF(COLUMN_DEFAULT IS NULL, '', CONCAT(' DEFAULT ', QUOTE(COLUMN_DEFAULT)))))
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'clientSource');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- clientStatus
SET @type = (SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'clientStatus');
SET @add = (SELECT GROUP_CONCAT(QUOTE(v) SEPARATOR ',') FROM (SELECT 'prospect' AS v UNION ALL SELECT 'active' UNION ALL SELECT 'inactive' UNION ALL SELECT 'blacklisted') AS w WHERE LOCATE(QUOTE(v), @type) = 0);
SET @sql = (SELECT IF(@add IS NULL OR DATA_TYPE <> 'enum', 'DO 0', CONCAT('ALTER TABLE clients MODIFY clientStatus ', LEFT(@type, CHAR_LENGTH(@type) - 1), ',', @add, ')', IF(IS_NULLABLE = 'NO', ' NOT NULL', ' NULL'), IF(COLUMN_DEFAULT IS NULL, '', CONCAT(' DEFAULT ', QUOTE(COLUMN_DEFAULT)))))
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'clientStatus');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- priority
SET @type = (SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'priority');
SET @add = (SELECT GROUP_CONCAT(QUOTE(v) SEPARATOR ',') FROM (SELECT 'vip' AS v UNION ALL SELECT 'high' UNION ALL SELECT 'medium' UNION ALL SELECT 'low') AS w WHERE LOCATE(QUOTE(v), @type) = 0);
SET @sql = (SELECT IF(@add IS NULL OR DATA_TYPE <> 'enum', 'DO 0', CONCAT('ALTER TABLE clients MODIFY priority ', LEFT(@type, CHAR_LENGTH(@type) - 1), ',', @add, ')', IF(IS_NULLABLE = 'NO', ' NOT NULL', ' NULL'), IF(COLUMN_DEFAULT IS NULL, '', CONCAT(' DEFAULT ', QUOTE(COLUMN_DEFAULT)))))
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'clients' AND COLUMN_NAME = 'priority');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 11) Index on leads(address_id): only when no index starts with that column yet.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'address_id' AND SEQ_IN_INDEX = 1) = 0,
  'ALTER TABLE leads ADD INDEX idx_leads_address (address_id)', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 12) Foreign key leads.address_id -> lead_addresses.id. Added ONLY when:
--       a) leads and lead_addresses are both InnoDB,
--       b) no lead points to an address that does not exist (orphan), and
--       c) there is no foreign key on leads.address_id yet.
--     Otherwise only the index from step 11 stays, and the result below says why.
SET @innodb = (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('leads', 'lead_addresses') AND ENGINE = 'InnoDB');
SET @orphans = (SELECT COUNT(*) FROM leads l LEFT JOIN lead_addresses a ON a.id = l.address_id WHERE l.address_id IS NOT NULL AND a.id IS NULL);
SET @has_fk = (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'address_id' AND REFERENCED_TABLE_NAME IS NOT NULL);
SET @sql = IF(@innodb = 2 AND @orphans = 0 AND @has_fk = 0,
  'ALTER TABLE leads ADD CONSTRAINT fk_leads_address FOREIGN KEY (address_id) REFERENCES lead_addresses (id) ON DELETE SET NULL ON UPDATE CASCADE',
  'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 13) Result of step 12 (read only).
SELECT CASE
  WHEN (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leads' AND COLUMN_NAME = 'address_id' AND REFERENCED_TABLE_NAME IS NOT NULL) > 0 THEN 'Foreign key on leads.address_id is in place'
  WHEN @innodb <> 2 THEN 'Foreign key skipped: leads / lead_addresses is not InnoDB (index only)'
  ELSE CONCAT('Foreign key skipped: ', @orphans, ' lead(s) point to a missing address (index only)')
END AS migration_result;
