// Attendance Management Page - Handles the main attendance management interface
import { useEffect, useRef } from "react";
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
  const tabsRef = useRef(null);

  useEffect(() => {
    dispatch(fetchSettings());
  }, [dispatch]);

  // Active tab ko scroll karke dikhao (mobile par jab tab screen ke bahar ho)
  useEffect(() => {
    const active = tabsRef.current?.querySelector('[aria-current="page"], .active');
    active?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [section, loaded]);

  // Mouse wheel (upar-neeche) se tabs left-right khiskein
  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // touchpad ka sideways scroll waise hi chalega
      if (el.scrollWidth <= el.clientWidth) return; // sab tabs dikh rahe hain to kuch mat karo
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [loaded]);

  if (!loaded) return <PageState keys={["myPermissions"]} />;

  const allowed = MANAGEMENT_SECTIONS.filter((item) => canAny(...item.permissions));
  if (!allowed.length) {
    return (
      <Card title="Attendance Management" bodyClassName="">
        <EmptyState icon="bx-lock-alt" message="You do not have permission to access attendance management. Contact your administrator." />
      </Card>
    );
  }

  const current = allowed.find((item) => item.id === section);
  if (!current) return <Navigate to={ATTENDANCE_MANAGEMENT_PATH} replace />;
  const { Component } = current;

  return (
    <>
      <div className="card print:hidden">
        <div className="px-5 pt-4 pb-3">
          <h4 className="text-lg">Attendance Management</h4>
          <p className="text-xs">Leave and attendance policies for all employees</p>
        </div>

        {/* Tabs ek row me; scrollbar chhupa hua, swipe / touchpad / mouse wheel se khiskte hain */}
        <div
          ref={tabsRef}
          className="overflow-x-auto overscroll-x-contain border-t scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div className="min-w-max px-3">
            <TabNav
              tabs={allowed.map((item) => ({ ...item, to: `${ATTENDANCE_MANAGEMENT_PATH}/${item.id}` }))}
              active={current.id}
            />
          </div>
        </div>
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
    </>
  );
}