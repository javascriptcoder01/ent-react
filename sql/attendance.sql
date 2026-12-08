-- ================= Attendance module tables (MySQL 8, InnoDB, utf8mb4) =================
-- Pehle se `employees` table honi chahiye. App DATETIME ko UTC mein store karta hai.

CREATE TABLE IF NOT EXISTS attendance_settings (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  office_start_time VARCHAR(5) NOT NULL DEFAULT '10:00',
  office_end_time VARCHAR(5) NOT NULL DEFAULT '19:00',
  late_grace_minutes INT NOT NULL DEFAULT 15,
  half_day_after_minutes INT NOT NULL DEFAULT 120,
  full_day_min_minutes INT NOT NULL DEFAULT 480,
  half_day_min_minutes INT NOT NULL DEFAULT 240,
  auto_punch_out TINYINT(1) NOT NULL DEFAULT 1,
  auto_punch_out_after_minutes INT NOT NULL DEFAULT 0,
  ot_enabled TINYINT(1) NOT NULL DEFAULT 0,
  ot_after_minutes INT NOT NULL DEFAULT 30,
  allow_punch_on_off_days TINYINT(1) NOT NULL DEFAULT 0,
  max_gps_accuracy_meters INT NOT NULL DEFAULT 200,
  regularization_days_limit INT NOT NULL DEFAULT 7,
  half_day_remainder_from_balance TINYINT(1) NOT NULL DEFAULT 1,
  leave_deduct_order JSON NOT NULL DEFAULT (JSON_ARRAY('CL','PL','SL')),
  updated_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attm_settings_app (app_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS attendance_working_days (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  day_of_week TINYINT NOT NULL,
  is_working TINYINT(1) NOT NULL DEFAULT 1,
  week_rule VARCHAR(20) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attm_working_day (app_id, day_of_week)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS office_locations (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  radius_meters INT NOT NULL DEFAULT 150,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  updated_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_attm_office_app (app_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS holidays (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  holiday_date DATE NOT NULL,
  name VARCHAR(150) NOT NULL,
  type ENUM('NATIONAL','FESTIVAL','OPTIONAL') NOT NULL DEFAULT 'FESTIVAL',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attm_holiday (app_id, holiday_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS attendance_job_runs (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  job_name VARCHAR(60) NOT NULL,
  run_key VARCHAR(60) NOT NULL,
  status VARCHAR(20) NOT NULL,
  details JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attm_job_run (app_id, job_name, run_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS leave_types (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  code VARCHAR(10) NOT NULL,
  name VARCHAR(100) NOT NULL,
  yearly_quota DECIMAL(5,1) NOT NULL DEFAULT 0,
  monthly_credit DECIMAL(5,1) NOT NULL DEFAULT 0,
  is_paid TINYINT(1) NOT NULL DEFAULT 1,
  auto_deduct TINYINT(1) NOT NULL DEFAULT 1,
  carry_forward TINYINT(1) NOT NULL DEFAULT 0,
  carry_forward_to_type_id INT NULL,
  max_carry_forward DECIMAL(6,1) NULL,
  deduct_priority INT NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attm_leave_type (app_id, code),
  CONSTRAINT fk_attm_leave_type_carry FOREIGN KEY (carry_forward_to_type_id) REFERENCES leave_types(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS leave_balances (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  emp_id INT NOT NULL,
  leave_type_id INT NOT NULL,
  year SMALLINT NOT NULL,
  month TINYINT NOT NULL,
  opening DECIMAL(6,1) NOT NULL DEFAULT 0,
  credited DECIMAL(6,1) NOT NULL DEFAULT 0,
  carried_forward DECIMAL(6,1) NOT NULL DEFAULT 0,
  used DECIMAL(6,1) NOT NULL DEFAULT 0,
  adjusted DECIMAL(6,1) NOT NULL DEFAULT 0,
  closing DECIMAL(6,1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attm_balance (app_id, emp_id, leave_type_id, year, month),
  CONSTRAINT fk_attm_balance_emp FOREIGN KEY (emp_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_attm_balance_type FOREIGN KEY (leave_type_id) REFERENCES leave_types(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS leave_requests (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  emp_id INT NOT NULL,
  leave_type_id INT NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  day_type ENUM('FULL','HALF') NOT NULL DEFAULT 'FULL',
  total_days DECIMAL(5,1) NOT NULL DEFAULT 0,
  reason VARCHAR(500) NULL,
  status ENUM('PENDING','APPROVED','REJECTED','CANCELLED','AUTO') NOT NULL DEFAULT 'PENDING',
  source ENUM('USER','ADMIN','SYSTEM') NOT NULL DEFAULT 'USER',
  deductions JSON NULL,
  reviewed_by INT NULL,
  reviewed_at DATETIME NULL,
  admin_remark VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_attm_leave_req_emp (app_id, emp_id, from_date),
  KEY idx_attm_leave_req_status (app_id, status),
  CONSTRAINT fk_attm_leave_req_emp FOREIGN KEY (emp_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_attm_leave_req_type FOREIGN KEY (leave_type_id) REFERENCES leave_types(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS leave_balance_logs (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  emp_id INT NOT NULL,
  leave_type_id INT NOT NULL,
  year SMALLINT NOT NULL,
  month TINYINT NOT NULL,
  days_change DECIMAL(6,1) NOT NULL,
  reason ENUM('CREDIT','USED','REFUND','CARRY_FORWARD','LAPSE','ADJUST') NOT NULL,
  ref_type VARCHAR(40) NULL,
  ref_id INT NULL,
  note VARCHAR(500) NULL,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_attm_balance_log (app_id, emp_id, year, month),
  CONSTRAINT fk_attm_balance_log_emp FOREIGN KEY (emp_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_attm_balance_log_type FOREIGN KEY (leave_type_id) REFERENCES leave_types(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS attendance (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  emp_id INT NOT NULL,
  att_date DATE NOT NULL,
  status ENUM('PRESENT','LEAVE','ABSENT','HOLIDAY','WEEK_OFF') NOT NULL,
  day_type ENUM('FULL','HALF') NULL,
  is_late TINYINT(1) NOT NULL DEFAULT 0,
  late_minutes INT NOT NULL DEFAULT 0,
  office_location_id INT NULL,
  punch_in_at DATETIME NULL,
  punch_out_at DATETIME NULL,
  punch_in_lat DECIMAL(10,7) NULL,
  punch_in_lng DECIMAL(10,7) NULL,
  punch_in_distance_m INT NULL,
  punch_in_accuracy_m INT NULL,
  punch_out_lat DECIMAL(10,7) NULL,
  punch_out_lng DECIMAL(10,7) NULL,
  punch_out_distance_m INT NULL,
  punch_out_accuracy_m INT NULL,
  punch_out_type ENUM('MANUAL','AUTO') NULL,
  work_minutes INT NOT NULL DEFAULT 0,
  ot_minutes INT NOT NULL DEFAULT 0,
  leave_type_id INT NULL,
  leave_days DECIMAL(3,1) NOT NULL DEFAULT 0,
  leave_deductions JSON NULL,
  leave_request_id INT NULL,
  source ENUM('GEO','ADMIN','REGULARIZATION','LEAVE','SYSTEM','CALENDAR') NOT NULL DEFAULT 'SYSTEM',
  marked_by INT NULL,
  remarks VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attm_attendance (app_id, emp_id, att_date),
  KEY idx_attm_attendance_date (app_id, att_date, status),
  KEY idx_att_leave_req (app_id, leave_request_id),
  CONSTRAINT fk_attm_attendance_emp FOREIGN KEY (emp_id) REFERENCES employees(id) ON DELETE CASCADE,
  CONSTRAINT fk_attm_attendance_office FOREIGN KEY (office_location_id) REFERENCES office_locations(id) ON DELETE SET NULL,
  CONSTRAINT fk_attm_attendance_type FOREIGN KEY (leave_type_id) REFERENCES leave_types(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- attendance_id par foreign key nahi: row delete (leave cancel) hone par bhi history bachni chahiye
CREATE TABLE IF NOT EXISTS attendance_history (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  attendance_id INT NOT NULL,
  emp_id INT NOT NULL,
  att_date DATE NOT NULL,
  old_status VARCHAR(20) NULL,
  new_status VARCHAR(20) NULL,
  old_day_type VARCHAR(10) NULL,
  new_day_type VARCHAR(10) NULL,
  changed_by INT NULL,
  reason VARCHAR(500) NULL,
  meta JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_attm_history_emp (app_id, emp_id, att_date),
  KEY idx_attm_history_attendance (attendance_id),
  CONSTRAINT fk_attm_history_emp FOREIGN KEY (emp_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS attendance_regularizations (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  emp_id INT NOT NULL,
  att_date DATE NOT NULL,
  requested_punch_in VARCHAR(5) NULL,
  requested_punch_out VARCHAR(5) NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('PENDING','APPROVED','REJECTED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  reviewed_by INT NULL,
  reviewed_at DATETIME NULL,
  admin_remark VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_attm_regularization_emp (app_id, emp_id, att_date),
  KEY idx_attm_regularization_status (app_id, status),
  CONSTRAINT fk_attm_regularization_emp FOREIGN KEY (emp_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- userpermissions se alag: purana permission page poora JSON replace karta hai
CREATE TABLE IF NOT EXISTS attendance_permissions (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  app_id INT NOT NULL,
  emp_id INT NOT NULL,
  permissions JSON NOT NULL,
  updated_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attm_permission (app_id, emp_id),
  CONSTRAINT fk_attm_permission_emp FOREIGN KEY (emp_id) REFERENCES employees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ================= Optional seed (uncomment karke chalao) =================
-- SET @app_id := 1;
--
-- INSERT IGNORE INTO attendance_settings (app_id) VALUES (@app_id);
--
-- INSERT IGNORE INTO attendance_working_days (app_id, day_of_week, is_working) VALUES
--   (@app_id, 0, 0), (@app_id, 1, 1), (@app_id, 2, 1), (@app_id, 3, 1),
--   (@app_id, 4, 1), (@app_id, 5, 1), (@app_id, 6, 1);
--
-- INSERT IGNORE INTO leave_types
--   (app_id, code, name, yearly_quota, monthly_credit, is_paid, auto_deduct, carry_forward, max_carry_forward, deduct_priority)
-- VALUES
--   (@app_id, 'CL', 'Casual Leave',    12,  1,   1, 1, 0, NULL, 1),
--   (@app_id, 'PL', 'Privilege Leave', 12,  1,   1, 1, 1, 30,   2),
--   (@app_id, 'SL', 'Sick Leave',      6,   0.5, 1, 1, 0, NULL, 3),
--   (@app_id, 'ML', 'Maternity Leave', 182, 0,   1, 0, 0, NULL, 99);
--
-- UPDATE leave_types SET carry_forward_to_type_id = id WHERE app_id = @app_id AND code = 'PL';
