import Modal from "@/features/attendance/components/AttModal";
import MarkAttendanceForm from "./MarkAttendanceForm";

// employee = { empId, name, dept }, date = "YYYY-MM-DD"
export default function MarkAttendanceModal({ employee, date, onClose }) {
  return (
    <Modal open title="Attendance mark karein" onClose={onClose} size="max-w-lg">
      <MarkAttendanceForm employee={employee} fixedDate={date} onDone={onClose} onCancel={onClose} />
    </Modal>
  );
}
