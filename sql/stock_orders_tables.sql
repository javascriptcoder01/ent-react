-- Stock module ORDER tables: supplier/manufacturer purchase orders, receipts, client orders and deliveries.
-- Models: models/StockSchema.js. Safe to run more than once (CREATE TABLE IF NOT EXISTS). Works on MySQL 8 and MariaDB.
-- Column names are camelCase (the models do not use underscored: true); timestamps use the Sequelize default names.
-- These tables are NOT soft-deleted (no paranoid, no deletedAt). Deleted orders are status="Cancelled".

-- Supplier and Manufacturer orders share one table (partyType = "supplier" | "manufacturer").
-- orderNo is the number shown on screen (1, 2, 3 ... per app and per type); id is the row id used by the API.
-- partyName / productName / unit / price are a snapshot taken when the order is made.
CREATE TABLE IF NOT EXISTS stock_purchase_orders (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  partyType VARCHAR(15) NOT NULL,                -- "supplier" | "manufacturer"
  orderNo INT NOT NULL,
  partyId INT NOT NULL,
  partyName VARCHAR(150) NOT NULL,
  productId INT NOT NULL,
  productName VARCHAR(150) NOT NULL,
  unit VARCHAR(20) NOT NULL,
  qty INT NOT NULL,
  received INT NOT NULL DEFAULT 0,
  expectedDate DATE NULL,                        -- Required By
  notes TEXT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Ordered', -- Ordered | Partially Received | Received | Cancelled
  price DECIMAL(12,2) NOT NULL DEFAULT 0.00,     -- per pack, Admin only
  priceUnit VARCHAR(20) NULL,
  packSize INT NOT NULL DEFAULT 1,
  requestedBy VARCHAR(100) NULL,
  updatedBy VARCHAR(100) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_stock_purchase_order (app_id, partyType, orderNo),
  KEY idx_stock_purchase_order_app_product_status (app_id, productId, status),
  KEY idx_stock_purchase_order_app_party_status (app_id, partyType, partyId, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per goods-receipt against a Supplier / Manufacturer order.
-- Adding a receipt increases Inventory qty in the same transaction (see controllers/StockCtrl.js).
CREATE TABLE IF NOT EXISTS stock_purchase_receipts (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  orderId INT NOT NULL,
  qty INT NOT NULL,
  receivedDate DATE NOT NULL,
  receivedBy VARCHAR(100) NULL,
  createdAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_stock_purchase_receipt_order (orderId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Client orders: orders FROM clients (we deliver goods to them).
-- Delivering reduces Inventory qty in the same transaction (see controllers/StockCtrl.js).
CREATE TABLE IF NOT EXISTS stock_client_orders (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  orderNo INT NOT NULL,
  client VARCHAR(150) NOT NULL,
  company VARCHAR(150) NULL,
  gstNo VARCHAR(15) NULL,
  contact VARCHAR(20) NOT NULL,
  enquiryRef VARCHAR(30) NULL,                   -- Lead Source: IndiaMART, Flipcart, Amazon, Meesho, Just Dial, Website, Reference
  orderNumber VARCHAR(100) NULL,               -- marketplace Order Number (Amazon / Flipcart / Meesho)
  productId INT NOT NULL,
  productName VARCHAR(150) NOT NULL,
  unit VARCHAR(20) NOT NULL,
  qty INT NOT NULL,
  delivered INT NOT NULL DEFAULT 0,
  dueDate DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Open',    -- Open | Partially Delivered | Delivered | Cancelled
  createdBy VARCHAR(100) NULL,
  updatedBy VARCHAR(100) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_stock_client_order (app_id, orderNo),
  KEY idx_stock_client_order_app_product_status (app_id, productId, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One row per delivery made against a Client order.
CREATE TABLE IF NOT EXISTS stock_client_deliveries (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  orderId INT NOT NULL,
  qty INT NOT NULL,
  deliveredDate DATE NOT NULL,
  deliveredBy VARCHAR(100) NULL,
  createdAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_stock_client_delivery_order (orderId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- EXISTING DATABASE ONLY: stock_client_orders was created before the marketplace Order Number column existed.
-- Run this once (safe to skip on a fresh setup):
-- ALTER TABLE stock_client_orders ADD COLUMN orderNumber VARCHAR(100) NULL AFTER enquiryRef;
