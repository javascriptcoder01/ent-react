// Admin: ek employee ka mahina (calendar + summary + history)
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { todayInTz } from "@/utils/attendanceTime";
import { ATT_PERMISSIONS } from "../attendance.constants";
import { fetchUserMonth } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import AttendanceHistoryTable from "./AttendanceHistoryTable";
import MarkAttendanceModal from "./MarkAttendanceModal";
import AttendanceCalendar from "./month/AttendanceCalendar";
import AttendanceList from "./month/AttendanceList";
import DayDetailModal from "./month/DayDetailModal";
import LeaveBalanceCard from "./month/LeaveBalanceCard";
import MonthlySummary from "./month/MonthlySummary";
import MonthSwitcher from "./MonthSwitcher";
import PageState from "@/features/attendance/components/PageState";
import LoadError from "@/features/attendance/components/LoadError";

const VIEWS = [
  { id: "calendar", label: "Calendar", icon: "bx-calendar" },
  { id: "list", label: "List", icon: "bx-list-ul" },
];

export default function UserAttendanceDetail({ empId, month, settings, backTo, onMonth }) {
  const dispatch = useAppDispatch();
  const resource = useAppSelector(selectResource("userMonth"));
  const { can } = useAttendancePermission();
  const [view, setView] = useState(() => (window.matchMedia("(max-width: 767px)").matches ? "list" : "calendar"));
  const [selected, setSelected] = useState(null);
  const [marking, setMarking] = useState(null); // date

  useEffect(() => {
    dispatch(fetchUserMonth({ empId, month }));
  }, [dispatch, empId, month]);

  // kisi aur employee / mahine ka purana data na dikhe
  const data = resource.data?.month === month && resource.data.employee.id === empId ? resource.data : null;
  const today = todayInTz(settings.timezone);

  const back = (
    <Link to={backTo} className="font-medium text-primary">
      ← Report
    </Link>
  );

  if (!data) {
    return (
      <>
        {back}
        <PageState keys={["userMonth"]} />
      </>
    );
  }

  const { employee } = data;
  const views = { days: data.days, today, timezone: settings.timezone, onSelect: setSelected };
  const mayMark = (day) => can(ATT_PERMISSIONS.ATT_MARK) && day.attDate <= today && day.state !== "BEFORE_JOINING";

  return (
    <>
      {back}
      <LoadError keys={["userMonth"]} />
      <section className="card">
        <div className="card-header">
          <div>
            <h5 className="text-base">{employee.name}</h5>
            <p className="text-xs">{[employee.username, employee.dept, employee.desg].filter(Boolean).join(" · ")}</p>
          </div>
          <MonthSwitcher month={month} onChange={onMonth} />
        </div>
        <div className="flex justify-end gap-1 px-5 pt-3">
          {VIEWS.map((v) => (
            <Button key={v.id} size="sm" icon={v.icon} variant={view === v.id ? "primary" : "outline"} aria-pressed={view === v.id} onClick={() => setView(v.id)}>
              {v.label}
            </Button>
          ))}
        </div>
        {view === "list" ? <AttendanceList {...views} /> : <AttendanceCalendar month={month} {...views} />}
      </section>

      <MonthlySummary summary={data.summary} lateCount={data.lateCount} />
      <LeaveBalanceCard balance={data.leaveBalance} linkTo={null} />
      <AttendanceHistoryTable history={data.history} timezone={settings.timezone} />

      {selected && (
        <DayDetailModal
          day={selected}
          settings={settings}
          today={today}
          onClose={() => setSelected(null)}
          actions={
            mayMark(selected) && (
              <Button
                icon="bx-edit"
                onClick={() => {
                  setMarking(selected.attDate);
                  setSelected(null);
                }}
              >
                Status badlein
              </Button>
            )
          }
        />
      )}
      {marking && <MarkAttendanceModal employee={{ ...employee, empId }} date={marking} onClose={() => setMarking(null)} />}
    </>
  );
}
