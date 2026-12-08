// 423 MONTH_LOCKED: backend ka message + (jise haq ho) unlock ka link
import { Link } from "react-router-dom";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { ATT_PERMISSIONS, ATTENDANCE_MANAGEMENT_PATH } from "../attendance.constants";
import { selectSaveError } from "../attendanceSelectors";

export default function MonthLockNotice({ op, date }) {
  const error = useAppSelector(selectSaveError(op));
  const { can } = useAttendancePermission();
  if (error?.code !== "MONTH_LOCKED") return null;

  return (
    <div>
      <ErrorMessage message={error.message} />
      {can(ATT_PERMISSIONS.ATT_SETTINGS_MANAGE) && (
        <Link className="mt-1 inline-block font-medium text-primary underline" to={`${ATTENDANCE_MANAGEMENT_PATH}/jobs?month=${(date ?? "").slice(0, 7)}`}>
          Month unlock karein
        </Link>
      )}
    </div>
  );
}
