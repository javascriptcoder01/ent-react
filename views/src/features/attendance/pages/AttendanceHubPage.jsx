// Attendance Hub Page - Main interface for attendance-related features
import { useEffect } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import EmptyState from "@/components/feedback/EmptyState";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { ATT_PERMISSIONS, ATTENDANCE_BASE_PATH, ATTENDANCE_MANAGEMENT_PATH, ATTENDANCE_TABS, SETTINGS_PERMISSIONS } from "../attendance.constants";
import { usePendingCounts } from "../hooks/usePendingCounts";
import TabNav from "../components/TabNav";
import AttendanceReportPage from "./AttendanceReportPage";
import DailyAttendancePage from "./DailyAttendancePage";
import LeaveApprovalsPage from "./LeaveApprovalsPage";
import LeaveBalancesPage from "./LeaveBalancesPage";
import MarkAttendancePage from "./MarkAttendancePage";
import MyAttendancePage from "./MyAttendancePage";
import MyLeavesPage from "./MyLeavesPage";
import MyRegularizationsPage from "./MyRegularizationsPage";
import PunchPage from "./PunchPage";
import RegularizationApprovalsPage from "./RegularizationApprovalsPage";
import PageState from "@/features/attendance/components/PageState";

const PAGES = {
  punch: <PunchPage />,
  "my-attendance": <MyAttendancePage />,
  "my-leaves": <MyLeavesPage />,
  "leave-approvals": <LeaveApprovalsPage />,
  "leave-balances": <LeaveBalancesPage />,
  "my-regularizations": <MyRegularizationsPage />,
  report: <AttendanceReportPage />,
  daily: <DailyAttendancePage />,
  mark: <MarkAttendancePage />,
  "regularization-approvals": <RegularizationApprovalsPage />,
};

// purane /hr/attendance/settings?section=... links ke naye section naam
const OLD_SECTIONS = {
  timing: "timing",
  "working-days": "working-days",
  holidays: "holidays",
  late: "late-half-day",
  overtime: "overtime",
  "leave-types": "leave-policy",
  office: "office-locations",
  permissions: "employee-access",
  jobs: "jobs",
};

function oldSettingsLink(params) {
  const rest = new URLSearchParams(params);
  const section = OLD_SECTIONS[rest.get("section")];
  rest.delete("section");
  const query = rest.toString();
  return `${ATTENDANCE_MANAGEMENT_PATH}${section ? `/${section}` : ""}${query ? `?${query}` : ""}`;
}

export default function AttendanceHubPage() {
  const { tab } = useParams();
  const { can, canAny, loaded } = useAttendancePermission();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const allowed = Object.entries(ATTENDANCE_TABS)
    .filter(([, item]) => can(item.permission))
    .map(([id, item]) => ({ ...item, id, to: `${ATTENDANCE_BASE_PATH}/${id}` }));
  const current = allowed.find((item) => item.id === tab);
  const counts = usePendingCounts({
    leaves: loaded && can(ATT_PERMISSIONS.LEAVE_APPROVE),
    regularizations: loaded && can(ATT_PERMISSIONS.ATT_APPROVE_REGULARIZATION),
  });

  const title = current?.label;
  useEffect(() => {
    if (!title) return undefined;
    const previous = document.title;
    document.title = `Attendance · ${title}`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  if (tab === "settings") return <Navigate to={oldSettingsLink(params)} replace />;
  if (!loaded) return <PageState keys={["myPermissions"]} />;

  const manageButton = canAny(...SETTINGS_PERMISSIONS) && (
    <Button size="sm" variant="outline" icon="bx-cog" onClick={() => navigate(ATTENDANCE_MANAGEMENT_PATH)}>
      Attendance Management
    </Button>
  );

  if (!allowed.length) {
    return (
      <Card title="Attendance" actions={manageButton} bodyClassName="">
        <EmptyState icon="bx-lock-alt" message="Aapko attendance ka access nahi hai, admin se baat karein" />
      </Card>
    );
  }

  if (!current) {
    // phone par ya sirf apni attendance wale: Punch; desktop admin: Report
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const preferred = !mobile && can(ATT_PERMISSIONS.ATT_VIEW_ALL) ? "report" : "punch";
    const fallback = allowed.find((item) => item.id === preferred) ?? allowed[0];
    return <Navigate to={fallback.to} replace />;
  }

  return (
    <>
      <Card title="Attendance" actions={manageButton} bodyClassName="">
        <TabNav tabs={allowed.map((item) => ({ ...item, badge: counts[item.id] }))} active={current.id} />
      </Card>
      {PAGES[current.id]}
    </>
  );
}
