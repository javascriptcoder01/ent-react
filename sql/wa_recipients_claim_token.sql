-- WhatsApp Bulk: column used to lock a batch while it is being sent.
-- Run once per database. Check first with: SHOW COLUMNS FROM wa_campaign_recipients LIKE 'claimToken';
ALTER TABLE wa_campaign_recipients
  ADD COLUMN claimToken VARCHAR(36) NULL AFTER status,
  ADD INDEX idx_wa_claim (claimToken);
