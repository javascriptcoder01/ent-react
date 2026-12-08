import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "@/components/common/Button";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { monthLabel, shiftMonth, todayInTz } from "@/utils/attendanceTime";
import { fetchMyMonth, fetchSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import AttendanceCalendar from "../components/month/AttendanceCalendar";
import AttendanceList from "../components/month/AttendanceList";
import DayDetailModal from "../components/month/DayDetailModal";
import LeaveBalanceCard from "../components/month/LeaveBalanceCard";
import MonthlySummary from "../components/month/MonthlySummary";
import RegularizeForm from "../components/month/RegularizeForm";
import PageState from "@/features/attendance/components/PageState";
import LoadError from "@/features/attendance/components/LoadError";

const VIEWS = [
  { id: "calendar", label: "Calendar", icon: "bx-calendar" },
  { id: "list", label: "List", icon: "bx-list-ul" },
];
const isMonth = (value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value ?? "");
const defaultView = () => (window.matchMedia("(max-width: 767px)").matches ? "list" : "calendar");

export default function MyAttendancePage() {
  const dispatch = useAppDispatch();
  const settingsResource = useAppSelector(selectResource("settings"));
  const monthResource = useAppSelector(selectResource("myMonth"));
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState(null);
  const [regularizing, setRegularizing] = useState(null);

  const settings = settingsResource.data?.settings;
  const today = settings ? todayInTz(settings.timezone) : null;
  // URL mein month / view, taaki reload aur back button sahi chalein
  const month = isMonth(params.get("month")) ? params.get("month") : today?.slice(0, 7);
  const view = VIEWS.some((v) => v.id === params.get("view")) ? params.get("view") : defaultView();

  useEffect(() => {
    dispatch(fetchSettings());
  }, [dispatch]);

  useEffect(() => {
    if (month) dispatch(fetchMyMonth({ month }));
  }, [dispatch, month]);

  // doosre month ka purana data na dikhe
  const data = monthResource.data?.month === month ? monthResource.data : null;
  if (!settings || !data) return <PageState keys={["settings", "myMonth"]} />;

  const go = (changes) => setParams({ month, view, ...changes }, { replace: true });

  const regularize = (day) => {
    setSelected(null);
    setRegularizing(day);
  };

  const views = { days: data.days, today, timezone: settings.timezone, onSelect: setSelected };

  return (
    <>
      <LoadError keys={["settings", "myMonth"]} />
      <section className="card">
        <div className="card-header">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" icon="bx-chevron-left" aria-label="Previous month" onClick={() => go({ month: shiftMonth(month, -1) })} />
            <h5 className="min-w-36 text-center text-base">{monthLabel(month)}</h5>
            <Button variant="outline" size="sm" icon="bx-chevron-right" aria-label="Next month" onClick={() => go({ month: shiftMonth(month, 1) })} />
          </div>
          <div className="flex gap-1">
            {VIEWS.map((v) => (
              <Button key={v.id} size="sm" icon={v.icon} variant={view === v.id ? "primary" : "outline"} aria-pressed={view === v.id} onClick={() => go({ view: v.id })}>
                {v.label}
              </Button>
            ))}
          </div>
        </div>
        {view === "list" ? <AttendanceList {...views} /> : <AttendanceCalendar month={month} {...views} />}
      </section>

      <MonthlySummary summary={data.summary} lateCount={data.lateCount} />
      <LeaveBalanceCard balance={data.leaveBalance} />

      {selected && (
        <DayDetailModal day={selected} settings={settings} today={today} onRegularize={regularize} onClose={() => setSelected(null)} />
      )}
      {regularizing && <RegularizeForm day={regularizing} settings={settings} today={today} onClose={() => setRegularizing(null)} />}
    </>
  );
}
