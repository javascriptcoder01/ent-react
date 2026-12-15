-- Bill Book: personal Daily Ledger (master admins only). Additive: new tables only, no existing table is touched.
-- Safe to run more than once (CREATE TABLE IF NOT EXISTS). Works on MySQL 8 and MariaDB.
-- Models: models/BillBookLedgerSchema.js. Columns marked "hidden" are optional and not shown in the UI yet.

-- A party / booking: who booked the event or trip, and for how much (deal amount)
CREATE TABLE IF NOT EXISTS ledger_parties (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  client_id INT NULL,                          -- clients.id when the party is an existing client (hidden)
  phone VARCHAR(20) NULL,                      -- hidden
  event_name VARCHAR(200) NULL,                -- hidden
  deal_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  status ENUM('OPEN', 'SETTLED', 'CANCELLED') NOT NULL DEFAULT 'OPEN',
  note TEXT NULL,                              -- hidden
  created_by VARCHAR(255) NULL,
  updated_by VARCHAR(255) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_ledger_party_app (app_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One money movement. party_id NULL = a general daily expense. Never deleted: a wrong entry is voided.
CREATE TABLE IF NOT EXISTS ledger_entries (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  party_id INT NULL,
  type ENUM('PAYMENT_IN', 'EXPENSE', 'REFUND') NOT NULL,
  expense_name VARCHAR(100) NULL,              -- what the money was spent on (expenses)
  paid_to VARCHAR(150) NULL,                   -- who was paid (expenses / refunds)
  amount DECIMAL(14,2) NOT NULL,               -- always > 0, the type decides in or out
  entry_date DATE NOT NULL,                    -- the day it happened (back-dated entries allowed)
  payment_mode VARCHAR(30) NULL,               -- hidden
  note TEXT NULL,                              -- hidden
  attachment VARCHAR(255) NULL,                -- hidden
  is_void TINYINT(1) NOT NULL DEFAULT 0,
  void_reason VARCHAR(500) NULL,               -- hidden
  voided_by VARCHAR(255) NULL,
  voided_at DATETIME NULL,
  created_by VARCHAR(255) NULL,
  updated_by VARCHAR(255) NULL,
  createdAt DATETIME NOT NULL,                 -- when it was typed in
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_ledger_entry_date (app_id, entry_date),
  KEY idx_ledger_entry_party (app_id, party_id, is_void)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Expense names typed before, offered again as suggestions (most used first)
CREATE TABLE IF NOT EXISTS ledger_expense_names (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  use_count INT NOT NULL DEFAULT 1,
  last_used_at DATETIME NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ledger_expense_name (app_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Audit trail of every add, edit, void and deal / status change: who, what, when, old -> new
CREATE TABLE IF NOT EXISTS ledger_activity_logs (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  entity ENUM('PARTY', 'ENTRY') NOT NULL,
  entity_id INT NOT NULL,
  party_id INT NULL,                           -- the party the change belongs to (NULL for general expenses)
  action ENUM('CREATE', 'UPDATE', 'VOID') NOT NULL,
  changes JSON NULL,                           -- { field: [oldValue, newValue] }
  done_by VARCHAR(255) NULL,
  createdAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_ledger_log_app (app_id, createdAt),
  KEY idx_ledger_log_party (app_id, party_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
