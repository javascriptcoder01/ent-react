import { useEffect, useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import FilterBar from "@/components/common/FilterBar";
import Input from "@/components/common/Input";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { formatLeaveDate, formatTime12, minutesToDuration, todayInTz } from "@/utils/attendanceTime";
import { ATT_PERMISSIONS } from "../attendance.constants";
import { fetchDaily, fetchSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import { SOURCE_LABELS } from "../components/dayStatus";
import MarkAttendanceModal from "../components/MarkAttendanceModal";
import StatusBadge from "../components/StatusBadge";
import ResourceTable from "@/features/attendance/components/ResourceTable";
import PageState from "@/features/attendance/components/PageState";

const REFRESH_MS = 120000;
const distance = (meters) => (meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`);
const offDay = (e, category) =>
  e.record ? ["HOLIDAY", "WEEK_OFF"].includes(e.record.status) : category !== "WORKING" && !e.beforeJoining;

const TILES = [
  ["present", "Present", (e) => e.record?.status === "PRESENT"],
  ["late", "Late", (e) => Boolean(e.record?.isLate)],
  ["half", "Half day", (e) => e.record?.status === "PRESENT" && e.record.dayType === "HALF"],
  ["leave", "On leave", (e) => e.record?.status === "LEAVE"],
  ["absent", "Absent", (e) => e.record?.status === "ABSENT"],
  ["notPunched", "Not punched yet", (e, category) => category === "WORKING" && !e.record && !e.beforeJoining],
  ["off", "Holiday / Week off", offDay],
];

export default function DailyAttendancePage() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectResource("settings"));
  const daily = useAppSelector(selectResource("daily"));
  const { can } = useAttendancePermission();
  const [picked, setPicked] = useState(""); // "" = aaj (raat badalne par bhi aaj hi rahe)
  const [filter, setFilter] = useState(null);
  const [search, setSearch] = useState("");
  const [marking, setMarking] = useState(null);

  const timezone = settings.data?.settings.timezone;
  const today = timezone ? todayInTz(timezone) : null;
  const date = picked || today;

  useEffect(() => {
    dispatch(fetchSettings());
  }, [dispatch]);

  useEffect(() => {
    if (!date) return undefined;
    dispatch(fetchDaily({ date }));
    if (picked) return undefined;
    // aaj ka view har 2 minute mein taaza
    const timer = setInterval(() => dispatch(fetchDaily({ date: todayInTz(timezone) }, { force: true })), REFRESH_MS);
    return () => clearInterval(timer);
  }, [dispatch, date, picked, timezone]);

  if (!date) return <PageState keys={["settings"]} />;

  const data = daily.data?.date === date ? daily.data : null;
  const employees = data?.employees ?? [];
  const category = data?.category;
  const test = TILES.find(([id]) => id === filter)?.[2];
  const term = search.trim().toLowerCase();
  const rows = employees.filter((e) => (!test || test(e, category)) && (!term || e.name.toLowerCase().includes(term)));

  const statusCell = (e) => {
    if (e.record) return <StatusBadge day={e.record} />;
    if (e.beforeJoining) return <StatusBadge day={{ state: "BEFORE_JOINING" }} />;
    return category === "WORKING" ? <Badge tone="neutral">Not punched yet</Badge> : <StatusBadge day={{ status: category }} />;
  };
  const nowrap = (content) => <span className="whitespace-nowrap">{content}</span>;

  const columns = [
    {
      key: "name",
      header: "Employee",
      className: "sticky left-0 z-10 bg-surface",
      render: (e) => (
        <div className="min-w-28">
          <p className="font-medium text-heading">{e.name}</p>
          <p className="text-xs">{e.dept}</p>
        </div>
      ),
    },
    { key: "status", header: "Status", render: (e) => nowrap(statusCell(e)) },
    {
      key: "in",
      header: "Punch in",
      render: (e) =>
        e.record?.punchIn
          ? nowrap(<>{formatTime12(e.record.punchIn)} {e.record.isLate && <Badge tone="warning">Late {e.record.lateMinutes}m</Badge>}</>)
          : "—",
    },
    {
      key: "out",
      header: "Punch out",
      render: (e) =>
        e.record?.punchOut
          ? nowrap(<>{formatTime12(e.record.punchOut)} {e.record.punchOutType === "AUTO" && <Badge tone="info">AUTO</Badge>}</>)
          : "—",
    },
    { key: "worked", header: "Worked", render: (e) => (e.record?.punchOut ? nowrap(minutesToDuration(e.record.workMinutes)) : "—") },
    { key: "distance", header: "Distance", render: (e) => (e.record?.punchInDistanceM != null ? nowrap(distance(e.record.punchInDistanceM)) : "—") },
    { key: "source", header: "Source", render: (e) => nowrap(SOURCE_LABELS[e.record?.source] ?? "—") },
    ...(can(ATT_PERMISSIONS.ATT_MARK)
      ? [{
          key: "action",
          header: "Action",
          render: (e) => (e.beforeJoining ? "—" : <Button size="sm" variant="outline" onClick={() => setMarking(e)}>Mark</Button>),
        }]
      : []),
  ];

  return (
    <Card title={`Daily — ${formatLeaveDate(date)}`} bodyClassName="">
      <FilterBar>
        <Input type="date" label="Date" max={today} value={date} onChange={(e) => setPicked(e.target.value >= today ? "" : e.target.value)} />
        <Input type="search" label="Employee" placeholder="Search name" value={search} onChange={(e) => setSearch(e.target.value)} />
      </FilterBar>

      <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-4 xl:grid-cols-7">
        {TILES.map(([id, label, matches]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(filter === id ? null : id)}
            className={`rounded-md bg-primary-soft px-4 py-3 text-left ${filter === id ? "ring-2 ring-primary" : ""}`}
          >
            <span className="block text-2xl font-semibold text-primary">{employees.filter((e) => matches(e, category)).length}</span>
            <span className="block text-xs tracking-wide uppercase">{label}</span>
          </button>
        ))}
      </div>

      <ResourceTable resourceKey="daily" columns={columns} rows={rows} loading={daily.loading} rowKey={(e) => e.empId} emptyText="Koi employee nahi" />
      {marking && <MarkAttendanceModal employee={marking} date={date} onClose={() => setMarking(null)} />}
    </Card>
  );
}
