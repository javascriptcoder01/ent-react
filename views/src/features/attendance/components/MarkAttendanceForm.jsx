// Admin ka attendance mark form (Mark tab aur modal dono)
import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import Input, { Select, Textarea } from "@/components/common/Input";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useDebounce } from "@/hooks/useDebounce";
import { effectLine } from "@/utils/attendanceEffect";
import { formatDays, minutesToDuration, timeToMinutes, todayInTz } from "@/utils/attendanceTime";
import { validateMarkForm } from "@/validations/attendance.validation";
import { fetchLeaveTypes, fetchMarkEmployees, fetchSettings, fetchUserMonth, markAttendance } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import { useSaveOp } from "../hooks/useSaveOp";
import { SOURCE_LABELS } from "./dayStatus";
import MonthLockNotice from "./MonthLockNotice";
import LoadError from "@/features/attendance/components/LoadError";
import PageState from "@/features/attendance/components/PageState";

const CHOICES = [
  { id: "FULL", label: "Present Full", status: "PRESENT", dayType: "FULL" },
  { id: "HALF", label: "Present Half", status: "PRESENT", dayType: "HALF" },
  { id: "LEAVE", label: "Leave", status: "LEAVE" },
  { id: "ABSENT", label: "Absent", status: "ABSENT" },
  { id: "HOLIDAY", label: "Holiday", status: "HOLIDAY" },
  { id: "WEEK_OFF", label: "Week off", status: "WEEK_OFF" },
];
const CATEGORY = { WORKING: "working day", HOLIDAY: "holiday", WEEK_OFF: "week off" };

// "Abhi: LEAVE · CL 1 din · source Auto (system)"
function currentText(day) {
  if (!day.status) {
    return day.state === "BEFORE_JOINING" ? "Abhi: joining se pehle ki date" : `Abhi: koi record nahi (${CATEGORY[day.calendar]})`;
  }
  return [
    `Abhi: ${day.status}${day.dayType === "HALF" ? " (Half)" : ""}`,
    day.leaveDays > 0 && `${day.leaveTypeCode ?? "Leave"} ${formatDays(day.leaveDays)}`,
    day.source && `source ${SOURCE_LABELS[day.source] ?? day.source}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

// employee list: report ki rows (naam + dept)
function EmployeePicker({ month, value, error, onChange }) {
  const dispatch = useAppDispatch();
  const report = useAppSelector(selectResource("markEmployees"));
  const [search, setSearch] = useState("");
  const query = useDebounce(search.trim());
  const [chosen, setChosen] = useState(null); // search badalne par bhi chuna hua rahe

  useEffect(() => {
    dispatch(fetchMarkEmployees({ month, limit: 200, search: query }));
  }, [dispatch, month, query]);

  const rows = report.data?.rows ?? [];
  const list = chosen && !rows.some((row) => row.empId === chosen.empId) ? [chosen, ...rows] : rows;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Input type="search" label="Employee search" placeholder="Name likhein" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Select
        label="Employee"
        required
        placeholder={report.loading ? "Loading..." : "Select"}
        error={error}
        value={value}
        options={list.map((row) => ({ value: row.empId, label: [row.name, row.dept].filter(Boolean).join(" — ") }))}
        onChange={(e) => {
          setChosen(list.find((row) => String(row.empId) === e.target.value) ?? null);
          onChange(e.target.value);
        }}
      />
      <LoadError keys={["markEmployees"]} className="sm:col-span-2" />
    </div>
  );
}

function Form({ settings, employee, fixedDate, onDone, onCancel }) {
  const dispatch = useAppDispatch();
  const types = useAppSelector(selectResource("leaveTypes"));
  const userMonth = useAppSelector(selectResource("userMonth"));
  const today = todayInTz(settings.timezone);
  const blank = { choice: "", leaveTypeId: "", punchIn: "", punchOut: "", remarks: "" };
  const [values, setValues] = useState({ empId: employee?.empId ?? "", date: fixedDate ?? today, ...blank });
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const [save, saving] = useSaveOp(markAttendance);

  const { empId, date } = values;
  const month = date.slice(0, 7);
  const ready = Boolean(empId) && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;

  useEffect(() => {
    if (ready) dispatch(fetchUserMonth({ empId: Number(empId), month }));
  }, [dispatch, ready, empId, month]);

  const data = ready && userMonth.data?.month === month && userMonth.data.employee.id === Number(empId) ? userMonth.data : null;
  const day = data?.days.find((item) => item.attDate === date);

  const choice = CHOICES.find((item) => item.id === values.choice);
  // unpaid type mark se nahi lagti (server balance kaatta hai)
  const paidTypes = (types.data ?? []).filter((type) => type.isActive !== false && type.isPaid);
  const type = paidTypes.find((item) => String(item.id) === String(values.leaveTypeId));
  // katauti hamesha chalu month ke balance se; purane month ka number dikhana galat hoga
  const balanceOf = (code) => (month === today.slice(0, 7) ? data?.leaveBalance.find((b) => b.code === code)?.closing : undefined);
  const present = choice?.status === "PRESENT";
  const worked = (timeToMinutes(values.punchOut) ?? 0) - (timeToMinutes(values.punchIn) ?? 0);

  const set = (changes) => {
    setValues((current) => ({ ...current, ...changes }));
    setErrors({});
    setTried(false);
  };
  const bind = (name) => ({ value: values[name], error: errors[name], onChange: (e) => set({ [name]: e.target.value }) });

  const submit = (event) => {
    event.preventDefault();
    const body = {
      empId: Number(empId) || "",
      date,
      status: choice?.status,
      dayType: choice?.dayType,
      leaveTypeId: choice?.status === "LEAVE" && type ? type.id : undefined,
      punchIn: present && values.punchIn ? values.punchIn : undefined,
      punchOut: present && values.punchOut ? values.punchOut : undefined,
      remarks: values.remarks.trim(),
    };
    const found = validateMarkForm(body, { today, requireRemarks: true });
    setErrors(found);
    if (Object.keys(found).length) return;
    setTried(true);
    save(body, () => {
      set(blank);
      onDone?.();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {employee ? (
        <Input label="Employee" readOnly value={[employee.name, employee.dept].filter(Boolean).join(" — ")} />
      ) : (
        <EmployeePicker month={today.slice(0, 7)} value={empId} error={errors.empId} onChange={(id) => set({ empId: id })} />
      )}
      <Input type="date" label="Date" required max={today} readOnly={Boolean(fixedDate)} className="sm:max-w-xs" {...bind("date")} />

      {ready && !userMonth.error && (
        <p className="rounded-md border border-border px-4 py-2 font-medium text-heading">
          {day ? currentText(day) : "Abhi ka status la rahe hain…"}
        </p>
      )}
      {ready && <LoadError keys={["userMonth"]} />}

      <div>
        <p className="label">Naya status *</p>
        <div className="flex flex-wrap gap-2">
          {CHOICES.map((item) => (
            <Button key={item.id} size="sm" variant={values.choice === item.id ? "primary" : "outline"} aria-pressed={values.choice === item.id} onClick={() => set({ choice: item.id })}>
              {item.label}
            </Button>
          ))}
        </div>
        {errors.status && <p className="mt-1 text-xs text-danger">{errors.status}</p>}
      </div>

      {present && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Input type="time" label="Punch in" {...bind("punchIn")} />
            <Input type="time" label="Punch out" {...bind("punchOut")} />
          </div>
          <p className="text-xs">{worked > 0 && values.punchIn ? `Worked: ${minutesToDuration(worked)}` : "Time optional hai; khali chhodne par purana punch rahega."}</p>
        </>
      )}

      {choice?.status === "LEAVE" && (
        <Select
          label="Leave type"
          options={[
            { value: "", label: "Auto (deduct order se)" },
            ...paidTypes.map((item) => {
              const balance = balanceOf(item.code);
              return { value: item.id, label: balance === undefined ? `${item.code} — ${item.name}` : `${item.code} — ${formatDays(balance)} available` };
            }),
          ]}
          {...bind("leaveTypeId")}
        />
      )}

      {choice && day && (
        <p className="rounded-md bg-primary-soft px-4 py-2 text-primary">
          {effectLine({
            current: day,
            next: { status: choice.status, dayType: choice.dayType, leaveTypeCode: type?.code },
            halfRemainder: settings.halfDayRemainderFromBalance,
            available: type ? balanceOf(type.code) : undefined,
          })}
        </p>
      )}

      <Textarea label="Remarks" required maxLength={500} {...bind("remarks")} />
      {tried && <MonthLockNotice op="markAttendance" date={date} />}

      <div className="flex justify-end gap-2">
        {onCancel && <Button variant="outline" onClick={onCancel}>Close</Button>}
        <Button type="submit" loading={saving}>Save</Button>
      </div>
    </form>
  );
}

// employee / fixedDate diye hon to wo badle nahi ja sakte (modal)
export default function MarkAttendanceForm(props) {
  const dispatch = useAppDispatch();
  const { data } = useAppSelector(selectResource("settings"));

  useEffect(() => {
    dispatch(fetchSettings());
    dispatch(fetchLeaveTypes());
  }, [dispatch]);

  if (!data) return <PageState keys={["settings"]} />;
  return <Form settings={data.settings} {...props} />;
}
