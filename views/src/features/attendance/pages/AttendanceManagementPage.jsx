// Management → Attendance Management: sab employees ki attendance / leave policy
import { useEffect } from "react";
import { Navigate, useParams } from "react-router-dom";
import Card from "@/components/common/Card";
import EmptyState from "@/components/feedback/EmptyState";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { ATTENDANCE_MANAGEMENT_PATH } from "../attendance.constants";
import { fetchSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import LoadError from "../components/LoadError";
import PageState from "../components/PageState";
import TabNav from "../components/TabNav";
import { MANAGEMENT_SECTIONS } from "./managementSections";

export default function AttendanceManagementPage() {
  const dispatch = useAppDispatch();
  const { section = "overview" } = useParams();
  const { canAny, loaded } = useAttendancePermission();
  const hasSettings = useAppSelector((state) => Boolean(selectResource("settings")(state).data));

  useEffect(() => {
    dispatch(fetchSettings());
  }, [dispatch]);

  if (!loaded) return <PageState keys={["myPermissions"]} />;

  const allowed = MANAGEMENT_SECTIONS.filter((item) => canAny(...item.permissions));
  if (!allowed.length) {
    return (
      <Card title="Attendance Management" bodyClassName="">
        <EmptyState icon="bx-lock-alt" message="Aapko attendance management ki permission nahi hai, admin se baat karein" />
      </Card>
    );
  }

  const current = allowed.find((item) => item.id === section);
  if (!current) return <Navigate to={ATTENDANCE_MANAGEMENT_PATH} replace />;
  const { Component } = current;

  return (
    <>
      <div className="card px-5 py-4 print:hidden">
        <h4 className="text-lg">Attendance Management</h4>
        <p className="text-xs">Sab employees ke liye attendance aur leave policy</p>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] print:block">
        <div className="card min-w-0 print:hidden">
          <TabNav vertical tabs={allowed.map((item) => ({ ...item, to: `${ATTENDANCE_MANAGEMENT_PATH}/${item.id}` }))} active={current.id} />
        </div>
        <div className="min-w-0">
          {hasSettings ? (
            <>
              <LoadError keys={["settings"]} className="mb-4" />
              <Component />
            </>
          ) : (
            <PageState keys={["settings"]} />
          )}
        </div>
      </div>
    </>
  );
}
