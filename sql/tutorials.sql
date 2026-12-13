-- Tutorials (user manuals) — models/TutorialSchema.js
-- Safe to run more than once. Works on MySQL 8 and MariaDB.
CREATE TABLE IF NOT EXISTS tutorials (
  id INT NOT NULL AUTO_INCREMENT,
  app_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  description VARCHAR(500) NULL,
  fileName VARCHAR(255) NOT NULL,
  originalName VARCHAR(255) NULL,
  fileSize INT NOT NULL DEFAULT 0,
  fileData LONGBLOB NULL, -- the PDF itself (sql/tutorials_file_data.sql adds it to older tables)
  sortOrder INT NOT NULL DEFAULT 0,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  createdBy VARCHAR(255) NULL,
  updatedBy VARCHAR(255) NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tutorial_title (app_id, title)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
