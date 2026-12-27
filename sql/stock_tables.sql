-- Stock module tables: inventory items, suppliers, manufacturers and the activity log.
-- Models: models/StockSchema.js. Safe to run more than once (CREATE TABLE IF NOT EXISTS). Works on MySQL 8 and MariaDB.
-- Column names are camelCase (the models do not use underscored: true); timestamps use the Sequelize default names.
-- Deletes are soft (deletedAt, paranoid models), so old orders can still show the record name.

-- Inventory item (Oil Seal, V-Belt ...). price is shown to and changed by Admin only (checked in the controller)
CREATE TABLE IF NOT EXISTS stock_inventory (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  sku VARCHAR(60) NOT NULL,                     -- Item Code / Part No.
  name VARCHAR(150) NOT NULL,
  category VARCHAR(30) NOT NULL,                -- allowed values: utils/stock.js
  size VARCHAR(100) NOT NULL,
  spec VARCHAR(30) NULL,                        -- Material: NBR, Viton, Silicon
  unit VARCHAR(20) NOT NULL,
  qty INT NOT NULL DEFAULT 0,
  reorder INT NOT NULL DEFAULT 0,               -- Low Stock Alert At
  price DECIMAL(12,2) NOT NULL DEFAULT 0.00,    -- Admin only
  rack VARCHAR(50) NULL,                        -- Rack / Location
  createdBy VARCHAR(100) NULL,
  updatedBy VARCHAR(100) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  deletedAt DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_stock_inventory_app_sku (app_id, sku),
  KEY idx_stock_inventory_app_category (app_id, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Suppliers (partyColumns, shared with stock_manufacturers). Soft-deleted (deletedAt).
CREATE TABLE IF NOT EXISTS stock_suppliers (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  contactPerson VARCHAR(100) NULL,
  contact VARCHAR(20) NOT NULL,
  email VARCHAR(150) NOT NULL,
  address VARCHAR(255) NOT NULL,
  gst VARCHAR(15) NULL,
  category VARCHAR(30) NOT NULL,                -- Product Supplied
  leadDays INT NULL,                            -- Delivery Lead Time
  paymentTerms VARCHAR(30) NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'Active', -- Active | Inactive
  createdBy VARCHAR(100) NULL,
  updatedBy VARCHAR(100) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  deletedAt DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_stock_suppliers_app_name (app_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Manufacturers: partyColumns + moq (Minimum Order Qty). Soft-deleted (deletedAt).
CREATE TABLE IF NOT EXISTS stock_manufacturers (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  contactPerson VARCHAR(100) NULL,
  contact VARCHAR(20) NOT NULL,
  email VARCHAR(150) NOT NULL,
  address VARCHAR(255) NOT NULL,
  gst VARCHAR(15) NULL,
  category VARCHAR(30) NOT NULL,                -- Product Manufactured
  leadDays INT NULL,                            -- Production Lead Time
  paymentTerms VARCHAR(30) NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'Active',
  moq INT NULL,                                 -- Minimum Order Qty
  createdBy VARCHAR(100) NULL,
  updatedBy VARCHAR(100) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  deletedAt DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_stock_manufacturers_app_name (app_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Activity log: who did what (Created / Updated / Deleted, later Ordered / Received / Delivered ...)
-- A log row is never edited, so there is no updatedAt.
CREATE TABLE IF NOT EXISTS stock_logs (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  module VARCHAR(40) NOT NULL,                  -- Inventory, Suppliers, Manufacturers, ...
  action VARCHAR(20) NOT NULL,
  recordId INT NULL,
  details TEXT NULL,
  doneBy VARCHAR(100) NULL,
  createdAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_stock_logs_app_created (app_id, createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
