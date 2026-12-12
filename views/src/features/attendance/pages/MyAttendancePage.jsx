import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "@/components/common/Button";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { monthLabel, shiftMonth, todayInTz } from "@/utils/attendanceTime";
import { fetchMyMonth, fetchMyRegularizations, fetchSettings } from "../attendanceActions";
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

// API response kisi bhi shape me aaye (array / { rows } / { requests }) — list nikaal lo
const toList = (data) => (Array.isArray(data) ? data : data?.rows ?? data?.requests ?? []);
const dateOf = (item) => String(item?.attDate ?? item?.date ?? "").slice(0, 10);

// Punch-in bhool gaya: pichhla working day jisme punch-in nahi hua
// (abhi tak koi record nahi, ya system ne auto Leave / Absent lagaya)
function forgotPunchIn(day, today) {
  const date = dateOf(day);
  if (!date || !today || date >= today) return false;
  if (day.state === "BEFORE_JOINING" || day.state === "UPCOMING") return false;
  if (!day.status) return day.calendar === "WORKING";
  return !day.punchInAt && day.source === "SYSTEM" && ["ABSENT", "LEAVE"].includes(day.status);
}

export default function MyAttendancePage() {
  const dispatch = useAppDispatch();
  const settingsResource = useAppSelector(selectResource("settings"));
  const monthResource = useAppSelector(selectResource("myMonth"));
  const regResource = useAppSelector(selectResource("myRegularizations"));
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
    if (!month) return;
    dispatch(fetchMyMonth({ month }));
    dispatch(fetchMyRegularizations({ month }));
  }, [dispatch, month]);

  // doosre month ka purana data na dikhe
  const data = monthResource.data?.month === month ? monthResource.data : null;

  // date → us din ki sabse nayi regularization request (poora object: reason, adminRemark, status ...)
  const requests = useMemo(() => {
    const map = {};
    toList(regResource.data)
      .filter((r) => dateOf(r).startsWith(month ?? "-"))
      .sort((a, b) => String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")))
      .forEach((r) => {
        map[dateOf(r)] = r;
      });
    return map;
  }, [regResource.data, month]);

  // har din ke saath: regularization (object), request (status), disabled, forgot (blinker)
  const days = useMemo(
    () =>
      (data?.days ?? []).map((day) => {
        const regularization = requests[dateOf(day)] ?? null;
        const request = regularization?.status ?? null;
        const pending = request === "PENDING";
        return {
          ...day,
          regularization,
          request,
          disabled: pending,
          forgot: !pending && forgotPunchIn(day, today),
        };
      }),
    [data?.days, requests, today],
  );

  if (!settings || !data) return <PageState keys={["settings", "myMonth"]} />;

  const go = (changes) => setParams({ month, view, ...changes }, { replace: true });

  // pending request wala din: kuch mat kholo
  const select = (day) => {
    if (!day?.disabled) setSelected(day);
  };

  const regularize = (day) => {
    setSelected(null);
    setRegularizing(day);
  };

  // form band hone par request list + month dobara lao, taaki "Pending" turant dikhe
  const closeRegularize = () => {
    setRegularizing(null);
    dispatch(fetchMyRegularizations({ month }));
    dispatch(fetchMyMonth({ month }));
  };

  const views = { days, today, timezone: settings.timezone, onSelect: select };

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
        <DayDetailModal
          day={selected}
          regularization={selected.regularization}
          settings={settings}
          today={today}
          onRegularize={regularize}
          onClose={() => setSelected(null)}
        />
      )}
      {regularizing && <RegularizeForm day={regularizing} settings={settings} today={today} onClose={closeRegularize} />}
    </>
  );
}