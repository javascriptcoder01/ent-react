-- Bill Book module: categories, payment accounts, bill entries (debit / credit) and their change log.
-- Models: models/BillBookSchema.js. Safe to run more than once (CREATE TABLE IF NOT EXISTS). Works on MySQL 8 and MariaDB.
-- Column names are snake_case; timestamps use the Sequelize default names (createdAt, updatedAt, deletedAt).

-- Expense / income heads, e.g. "Office Rent" (DEBIT) or "Client Payment" (CREDIT)
CREATE TABLE IF NOT EXISTS bill_categories (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  type ENUM('DEBIT', 'CREDIT') NOT NULL,
  color VARCHAR(7) NULL,                       -- "#RRGGBB"
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  created_by VARCHAR(255) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bill_category (app_id, type, name),
  KEY idx_bill_category_app (app_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Where money is paid from / received into: cash in hand, a bank account, UPI, a card
CREATE TABLE IF NOT EXISTS bill_accounts (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  type ENUM('CASH', 'BANK', 'UPI', 'CARD', 'OTHER') NOT NULL DEFAULT 'CASH',
  account_no VARCHAR(50) NULL,
  opening_balance DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  created_by VARCHAR(255) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bill_account (app_id, name),
  KEY idx_bill_account_app (app_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One bill / payment. DEBIT = money going out, CREDIT = money coming in. Soft-deleted (deletedAt).
CREATE TABLE IF NOT EXISTS bill_entries (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  entry_no VARCHAR(20) NOT NULL,               -- "DR-2026-00001" / "CR-2026-00001"
  type ENUM('DEBIT', 'CREDIT') NOT NULL,
  entry_date DATE NOT NULL,
  category_id INT NOT NULL,
  account_id INT NULL,
  party_type ENUM('CLIENT', 'VENDOR', 'EMPLOYEE', 'OTHER') NULL,
  party_id INT NULL,                           -- clients.id / vendors.id / employees.id (NULL for OTHER)
  party_name VARCHAR(150) NULL,                -- name at the time of entry
  bill_no VARCHAR(100) NULL,                   -- the party's bill / invoice number (sql/billbook_bb3_columns.sql)
  lead_id INT NULL,                            -- leads.id when the entry belongs to a lead
  description VARCHAR(500) NULL,
  reference_no VARCHAR(100) NULL,              -- bill / invoice / UTR number
  amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  tax_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,   -- amount + tax_amount
  paid_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  payment_status ENUM('UNPAID', 'PARTIAL', 'PAID') NOT NULL DEFAULT 'UNPAID',
  payment_date DATE NULL,                      -- date of the latest payment
  due_date DATE NULL,
  attachment VARCHAR(255) NULL,                -- stored file name of the bill copy
  notes TEXT NULL,
  created_by VARCHAR(255) NULL,
  updated_by VARCHAR(255) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  deletedAt DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bill_entry_no (app_id, entry_no),
  KEY idx_bill_entry_date (app_id, entry_date),
  KEY idx_bill_entry_type (app_id, type, entry_date),
  KEY idx_bill_entry_category (category_id),
  KEY idx_bill_entry_account (account_id),
  KEY idx_bill_entry_lead (app_id, lead_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Audit trail: who created / changed / deleted an entry, and what changed ({ field: [old, new] })
CREATE TABLE IF NOT EXISTS bill_entry_logs (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  entry_id INT NOT NULL,
  action ENUM('CREATE', 'UPDATE', 'DELETE', 'RESTORE') NOT NULL,
  changes JSON NULL,
  done_by VARCHAR(255) NULL,
  createdAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_bill_log_entry (app_id, entry_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
