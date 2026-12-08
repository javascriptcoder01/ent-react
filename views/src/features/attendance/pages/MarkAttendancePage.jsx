import Card from "@/components/common/Card";
import MarkAttendanceForm from "../components/MarkAttendanceForm";

export default function MarkAttendancePage() {
  return (
    <Card title="Mark Attendance" className="max-w-2xl">
      <MarkAttendanceForm />
    </Card>
  );
}
