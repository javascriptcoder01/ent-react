import { useEffect } from "react";
import { Link } from "react-router-dom";
import Card from "@/components/common/Card";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { ATT_PERMISSIONS, ATTENDANCE_BASE_PATH } from "../attendance.constants";
import { fetchSettings, fetchToday } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import CutoffsCard from "../components/punch/CutoffsCard";
import LocationStatus from "../components/punch/LocationStatus";
import PunchCard from "../components/punch/PunchCard";
import TodayHeader from "../components/punch/TodayHeader";
import PageState from "@/features/attendance/components/PageState";
import LoadError from "@/features/attendance/components/LoadError";

const REFRESH_MS = 60000;

const LINKS = [
  { tab: "my-leaves", label: "Leave apply karein", icon: "bx-calendar-minus", permission: ATT_PERMISSIONS.LEAVE_APPLY },
  { tab: "my-attendance", label: "Meri attendance", icon: "bx-calendar-check", permission: ATT_PERMISSIONS.ATT_VIEW_OWN },
];

export default function PunchPage() {
  const dispatch = useAppDispatch();
  const today = useAppSelector(selectResource("today"));
  const settings = useAppSelector(selectResource("settings"));
  const { can } = useAttendancePermission();

  // har minute aur app par wapas aane par aaj ka status taaza
  useEffect(() => {
    const refresh = () => dispatch(fetchToday(undefined, { force: true }));
    dispatch(fetchSettings());
    dispatch(fetchToday());
    const timer = setInterval(refresh, REFRESH_MS);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [dispatch]);

  if (!today.data || !settings.data) return <PageState keys={["today", "settings"]} />;

  const data = today.data;

  return (
    <>
      <LoadError keys={["today", "settings"]} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <TodayHeader today={data} loadedAt={today.loadedAt} />
          <PunchCard today={data} loadedAt={today.loadedAt} settings={settings.data.settings} leaveTypes={settings.data.leaveTypes} />
        </div>
        <div className="space-y-4">
          <LocationStatus
            offices={data.offices}
            maxAccuracy={settings.data.settings.maxGpsAccuracyMeters}
            punchedIn={Boolean(data.record?.punchInAt)}
          />
          <CutoffsCard cutoffs={data.cutoffs} />
          <Card>
            <div className="flex flex-col gap-2 sm:flex-row">
              {LINKS.filter((link) => can(link.permission)).map((link) => (
                <Link key={link.tab} className="btn btn-label flex-1" to={`${ATTENDANCE_BASE_PATH}/${link.tab}`}>
                  <i className={`bx ${link.icon}`} />
                  {link.label}
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
