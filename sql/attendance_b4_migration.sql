-- ================= B4 migration =================
-- SIRF un databases ke liye jahan sql/attendance.sql ka B3 tak wala version pehle chal chuka hai.
-- Ek hi baar chalayein. Naye database mein sirf sql/attendance.sql kaafi hai.

ALTER TABLE attendance ADD COLUMN leave_request_id INT NULL AFTER leave_deductions, ADD KEY idx_att_leave_req (app_id, leave_request_id);

-- Leave cancel par attendance row delete hoti hai; history phir bhi rehni chahiye
ALTER TABLE attendance_history DROP FOREIGN KEY fk_attm_history_attendance;
