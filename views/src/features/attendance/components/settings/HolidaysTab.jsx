import { useEffect, useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { todayInTz } from "@/utils/attendanceTime";
import { titleCase } from "@/utils/formatters";
import { validateHolidayForm } from "@/validations/attendance.validation";
import { HOLIDAY_TYPES } from "../../attendance.constants";
import { createHoliday, deleteHoliday, fetchHolidays, updateHoliday } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import { useSaveOp } from "../../hooks/useSaveOp";
import ConfirmModal from "../ConfirmModal";
import ResourceTable from "@/features/attendance/components/ResourceTable";

const PAST_WARNING = "Pichhli date ki attendance apne aap recalculate nahi hogi; zaroorat ho to admin mark karein";
const TYPE_TONES = { NATIONAL: "primary", FESTIVAL: "success", OPTIONAL: "warning" };
const TYPE_OPTIONS = HOLIDAY_TYPES.map((type) => ({ value: type, label: titleCase(type) }));

const format = (date, options) => new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

function HolidayModal({ holiday, saving, onSave, onClose }) {
  const [values, setValues] = useState(holiday);
  const [errors, setErrors] = useState({});
  const bind = (name) => ({
    value: values[name],
    error: errors[name],
    onChange: (event) => setValues((current) => ({ ...current, [name]: event.target.value })),
  });

  const submit = (event) => {
    event.preventDefault();
    const found = validateHolidayForm(values);
    setErrors(found);
    if (!Object.keys(found).length) onSave({ ...values, name: values.name.trim() });
  };

  return (
    <Modal open title={holiday.id ? "Edit Holiday" : "Add Holiday"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input type="date" label="Date" required {...bind("holidayDate")} />
        <Input label="Name" required maxLength={150} {...bind("name")} />
        <Select label="Type" required options={TYPE_OPTIONS} {...bind("type")} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button type="submit" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function HolidaysTab() {
  const dispatch = useAppDispatch();
  const timezone = useAppSelector((state) => state.attendance.resources.settings.data.settings.timezone);
  const { data, params, loading } = useAppSelector(selectResource("holidays"));
  const [year, setYear] = useState(() => Number(todayInTz(timezone).slice(0, 4)));
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [warning, setWarning] = useState("");

  const [create, creating] = useSaveOp(createHoliday);
  const [update, updating] = useSaveOp(updateHoliday);
  const [remove, deleting] = useSaveOp(deleteHoliday);

  useEffect(() => {
    dispatch(fetchHolidays({ year }));
  }, [dispatch, year]);

  // doosre saal ka purana data na dikhe
  const rows = params?.year === year ? data ?? [] : [];

  const done = (result, close) => {
    setWarning(result.affectsPastDate ? PAST_WARNING : "");
    close(null);
  };

  const save = ({ id, holidayDate, name, type }) => {
    const body = { holidayDate, name, type };
    const finish = (result) => done(result, setEditing);
    if (id) update({ id, ...body }, finish);
    else create(body, finish);
  };

  const columns = [
    { key: "holidayDate", header: "Date", render: (h) => <span className="whitespace-nowrap">{format(h.holidayDate, { day: "2-digit", month: "short", year: "numeric" })}</span> },
    { key: "day", header: "Day", render: (h) => format(h.holidayDate, { weekday: "long" }) },
    { key: "name", header: "Name" },
    { key: "type", header: "Type", render: (h) => <Badge tone={TYPE_TONES[h.type]}>{h.type}</Badge> },
    {
      key: "actions",
      header: "Actions",
      render: (h) => (
        <div className="flex gap-1">
          <Button variant="icon" icon="bx-edit" aria-label={`Edit ${h.name}`} onClick={() => setEditing({ id: h.id, holidayDate: h.holidayDate, name: h.name, type: h.type })} />
          <Button variant="icon" icon="bx-trash" aria-label={`Delete ${h.name}`} onClick={() => setRemoving(h)} />
        </div>
      ),
    },
  ];

  return (
    <section className="card">
      <div className="card-header">
        <h5 className="text-base">Holidays</h5>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" icon="bx-chevron-left" aria-label="Previous year" onClick={() => setYear(year - 1)} />
          <span className="font-semibold text-heading">{year}</span>
          <Button variant="outline" size="sm" icon="bx-chevron-right" aria-label="Next year" onClick={() => setYear(year + 1)} />
          <Button icon="bx-plus" onClick={() => setEditing({ holidayDate: "", name: "", type: HOLIDAY_TYPES[0] })}>Add Holiday</Button>
        </div>
      </div>
      <ErrorMessage tone="warning" message={warning} className="mx-5 mt-4" />
      <ResourceTable resourceKey="holidays" columns={columns} rows={rows} loading={loading} emptyText={`${year} mein koi holiday nahi`} />

      {editing && <HolidayModal holiday={editing} saving={creating || updating} onSave={save} onClose={() => setEditing(null)} />}
      <ConfirmModal
        open={Boolean(removing)}
        title="Delete Holiday"
        message={`"${removing?.name}" holiday delete karein?`}
        loading={deleting}
        onConfirm={() => remove({ id: removing.id }, (result) => done(result, setRemoving))}
        onClose={() => setRemoving(null)}
      />
    </section>
  );
}
