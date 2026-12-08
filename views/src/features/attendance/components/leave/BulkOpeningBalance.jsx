// Kai employees ka balance ek saath: chunein → preview → confirm → ek-ek karke
import { useCallback, useEffect, useRef, useState } from "react";
import { attendanceApi } from "@/api/services/attendance.api";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useAttendancePermission } from "@/hooks/useAttendancePermission";
import { getErrorMessage } from "@/utils/errorHandler";
import { retryResource } from "../../attendanceActions";
import { attendanceReducerActions } from "../../attendanceSlice";
import AttModal from "../AttModal";
import { changeFor, daysError, MODES, planRow } from "./bulkBalance";

const NO_TYPES = [];
const MODE_OPTIONS = [
  { value: MODES.SET, label: "Set balance to X" },
  { value: MODES.ADD, label: "Add days" },
];

// saare active employees (API ek baar mein 200 deti hai)
async function loadEmployees() {
  const rows = [];
  for (let page = 1, pages = 1; page <= pages; page += 1) {
    const { data } = await attendanceApi.getBalances({ page, limit: 200 });
    rows.push(...data.rows);
    pages = data.totalPages;
  }
  return rows;
}

export default function BulkOpeningBalance({ onClose }) {
  const dispatch = useAppDispatch();
  const allTypes = useAppSelector((state) => state.attendance.resources.leaveTypes.data) ?? NO_TYPES;
  const myEmpId = useAppSelector((state) => state.attendance.resources.myPermissions.data?.empId);
  const { isAdmin } = useAttendancePermission();
  // unpaid leave ka balance nahi rakha jata. Bina "manage types" haq ke API sirf active bhejti hai (isActive field ke bina)
  const types = allTypes.filter((type) => type.isActive !== false && type.isPaid);

  const [employees, setEmployees] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [values, setValues] = useState({ typeId: "", mode: MODES.SET, days: "", reason: "Opening balance" });
  const [selected, setSelected] = useState(() => new Set());
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState("form"); // form | preview | running | done
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState({ updated: [], skipped: [], failed: [], stopped: 0 });
  const stop = useRef(false);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      setEmployees(await loadEmployees());
    } catch (cause) {
      setLoadError(getErrorMessage(cause));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // page chhodne par loop ruk jaye
  useEffect(() => {
    stop.current = false;
    return () => {
      stop.current = true;
    };
  }, []);

  const type = types.find((t) => String(t.id) === String(values.typeId)) ?? types[0];
  const isOwn = (row) => !isAdmin && row.empId === myEmpId;
  const visible = (employees ?? []).filter((row) => row.name.toLowerCase().includes(search.trim().toLowerCase()));
  const selectable = visible.filter((row) => !isOwn(row));
  const allChecked = selectable.length > 0 && selectable.every((row) => selected.has(row.empId));
  const plan = type ? (employees ?? []).filter((row) => selected.has(row.empId)).map((row) => planRow(values.mode, Number(values.days), row, type.code)) : [];
  const targets = plan.filter((row) => !row.skip);

  const bind = (name) => ({
    value: values[name],
    onChange: (event) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      setError("");
    },
  });

  const toggle = (ids, checked) => {
    setSelected((current) => {
      const next = new Set(current);
      ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      return next;
    });
    setError("");
  };

  const preview = (event) => {
    event.preventDefault();
    const reason = values.reason.trim();
    let problem = daysError(values.mode, values.days);
    if (!problem && (reason.length < 3 || reason.length > 500)) problem = "Reason 3 se 500 characters ka likhein";
    if (!problem && !selected.size) problem = "Kam se kam ek employee chunein";
    setError(problem);
    if (!problem) setStep("preview");
  };

  const apply = async () => {
    const queue = plan;
    const summary = { updated: [], skipped: [], failed: [], stopped: 0 };
    const days = Number(values.days);
    setStep("running");
    setProgress({ done: 0, total: queue.length });

    for (const [index, row] of queue.entries()) {
      if (stop.current) {
        summary.stopped = queue.length - index;
        break;
      }
      try {
        let { change } = row;
        if (values.mode === MODES.SET) {
          // preview ke baad balance badla ho sakta hai, isliye taaza closing se farak
          const { data } = await attendanceApi.getBalances({ empId: row.empId });
          if (!data.rows.length) throw new Error("Employee nahi mila");
          change = changeFor(values.mode, days, Number(data.rows[0].balances[type.code]?.closing ?? 0));
        }
        if (change === 0 || (values.mode === MODES.ADD && row.skip)) {
          summary.skipped.push(row.name);
        } else {
          await attendanceApi.adjustBalance({ empId: row.empId, leaveTypeId: type.id, change, reason: values.reason.trim() });
          summary.updated.push(row.name);
        }
      } catch (cause) {
        summary.failed.push({ empId: row.empId, name: row.name, message: getErrorMessage(cause) });
      }
      setProgress({ done: index + 1, total: queue.length });
    }

    setResult(summary);
    setStep("done");
    // purana cache hatao, neeche ki table taaza karo
    dispatch(attendanceReducerActions.saveFinished({ op: "bulkBalance" }));
    dispatch(retryResource("balances"));
  };

  const running = step === "running";
  const percent = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  const footer = {
    preview: (
      <>
        <Button variant="outline" onClick={() => setStep("form")}>Wapas</Button>
        <Button disabled={!targets.length} onClick={apply}>Confirm ({targets.length} employees)</Button>
      </>
    ),
    running: <Button variant="outline" onClick={() => (stop.current = true)}>Rokein</Button>,
    done: <Button onClick={onClose}>Close</Button>,
  }[step];

  let body;
  if (loadError) {
    body = (
      <div className="flex flex-wrap items-center gap-3">
        <ErrorMessage message={loadError} />
        <Button size="sm" variant="outline" icon="bx-refresh" onClick={load}>Dobara try karein</Button>
      </div>
    );
  } else if (!employees) {
    body = <Loader />;
  } else if (!type) {
    body = <ErrorMessage tone="warning" message="Koi active paid leave type nahi hai" />;
  } else if (step === "form") {
    body = (
      <form onSubmit={preview} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-3">
          <Select autoFocus label="Leave type" options={types.map((t) => ({ value: t.id, label: `${t.code} — ${t.name}` }))} {...bind("typeId")} value={type.id} />
          <Select label="Mode" options={MODE_OPTIONS} {...bind("mode")} />
          <Input type="number" step="0.5" label={values.mode === MODES.SET ? "Balance (X din)" : "Din jodein"} {...bind("days")} />
        </div>
        <Input label="Reason" maxLength={500} {...bind("reason")} />
        <Input type="search" label="Employee" placeholder="Search name" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="rounded-md border border-border">
          <label className="flex items-center gap-2 border-b border-border px-3 py-2 font-medium text-heading">
            <input type="checkbox" checked={allChecked} onChange={(e) => toggle(selectable.map((row) => row.empId), e.target.checked)} />
            Sab chunein ({selected.size} chune hue)
          </label>
          <ul className="max-h-52 overflow-y-auto">
            {visible.map((row) => (
              <li key={row.empId}>
                <label className={`flex items-center gap-2 px-3 py-1.5 ${isOwn(row) ? "opacity-60" : ""}`}>
                  <input type="checkbox" disabled={isOwn(row)} checked={selected.has(row.empId)} onChange={(e) => toggle([row.empId], e.target.checked)} />
                  <span className="flex-1">
                    {row.name}
                    {row.dept && <span className="text-xs"> · {row.dept}</span>}
                    {isOwn(row) && <span className="block text-xs text-warning">Apna balance khud nahi badal sakte</span>}
                  </span>
                  <span className="text-xs whitespace-nowrap">{type.code}: {Number(row.balances[type.code]?.closing ?? 0)}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
        <ErrorMessage message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button type="submit">Preview</Button>
        </div>
      </form>
    );
  } else if (step === "preview") {
    body = (
      <div className="space-y-3">
        <p className="text-heading">
          {type.code}: {values.mode === MODES.SET ? `balance ${Number(values.days)} din set hoga` : `${Number(values.days)} din judenge`} · {targets.length} badlenge,{" "}
          {plan.length - targets.length} skip
        </p>
        {values.mode === MODES.ADD && <ErrorMessage tone="warning" message="Add days dobara chalane par din dobara judenge." />}
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                {["Employee", "Current", "Change", "Naya balance"].map((header) => <th key={header}>{header}</th>)}
              </tr>
            </thead>
            <tbody>
              {plan.map((row) => (
                <tr key={row.empId}>
                  <td className="text-heading">{row.name}</td>
                  <td>{row.current}</td>
                  <td>{row.skip ? <span className="text-xs">Skip — {row.skip}</span> : `${row.change > 0 ? "+" : ""}${row.change}`}</td>
                  <td className="font-semibold">{row.skip ? row.current : row.next}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  } else if (running) {
    body = (
      <div className="space-y-2">
        <div className="h-3 overflow-hidden rounded-full bg-body" role="progressbar" aria-label="Opening balance progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="h-full bg-primary transition-all" style={{ width: `${percent}%` }} />
        </div>
        <p>{progress.done} / {progress.total} employees. Khatam hone tak page band na karein.</p>
      </div>
    );
  } else {
    body = (
      <div className="space-y-3" role="status">
        <p className="text-heading">
          <b>{result.updated.length}</b> update hue · <b>{result.skipped.length}</b> skip · <b>{result.failed.length}</b> fail
          {result.stopped > 0 && <> · <b>{result.stopped}</b> rok diye gaye</>}
        </p>
        {result.failed.length > 0 && (
          <ul className="list-disc pl-5 text-danger">
            {result.failed.map((item) => <li key={item.empId}>{item.name}: {item.message}</li>)}
          </ul>
        )}
      </div>
    );
  }

  return (
    // chalte waqt Esc / bahar click se band nahi hota
    <AttModal open title="Opening balance (bulk)" size="max-w-2xl" onClose={running ? () => {} : onClose} footer={footer}>
      {body}
    </AttModal>
  );
}
