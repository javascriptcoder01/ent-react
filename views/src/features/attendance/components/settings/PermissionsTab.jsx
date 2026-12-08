import { useEffect, useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { useDebounce } from "@/hooks/useDebounce";
import { PERMISSION_LABELS, ATT_PERMISSIONS as P } from "../../attendance.constants";
import { fetchPermissions, resetEmployeePermissions, setMenuAccess, updateEmployeePermissions } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import { useSaveOp } from "../../hooks/useSaveOp";
import ResourceTable from "@/features/attendance/components/ResourceTable";
import ConfirmModal from "@/features/attendance/components/ConfirmModal";

const GROUPS = {
  Attendance: [P.ATT_PUNCH, P.ATT_VIEW_OWN, P.ATT_VIEW_ALL, P.ATT_MARK, P.ATT_APPROVE_REGULARIZATION],
  Leave: [P.LEAVE_APPLY, P.LEAVE_APPROVE, P.LEAVE_MANAGE_TYPES],
  Admin: [P.HOLIDAY_MANAGE, P.ATT_SETTINGS_MANAGE, P.OFFICE_LOCATION_MANAGE, P.ATT_PERMISSION_MANAGE],
};

const EMPLOYEE = [P.ATT_PUNCH, P.ATT_VIEW_OWN, P.LEAVE_APPLY];
const PRESETS = {
  employee: { label: "Employee", keys: EMPLOYEE },
  lead: { label: "Team Lead", keys: [...EMPLOYEE, P.ATT_VIEW_ALL, P.LEAVE_APPROVE, P.ATT_APPROVE_REGULARIZATION] },
  hr: { label: "HR", keys: Object.values(P).filter((key) => key !== P.ATT_PERMISSION_MANAGE) },
};
const PRESET_OPTIONS = Object.entries(PRESETS).map(([value, preset]) => ({ value, label: preset.label }));

const SOURCES = {
  ADMIN: { label: "Admin", tone: "primary" },
  ATTENDANCE_TABLE: { label: "Custom", tone: "warning" },
  USERPERMISSIONS: { label: "Custom", tone: "warning" },
  DEFAULT: { label: "Default", tone: "neutral" },
};

const same = (a, b) => a.length === b.length && a.every((key) => b.includes(key));

export default function PermissionsTab() {
  const dispatch = useAppDispatch();
  const { data, loading } = useAppSelector(selectResource("permissions"));
  const [search, setSearch] = useState("");
  const query = useDebounce(search.trim());
  const [drafts, setDrafts] = useState({}); // { empId: [keys] }
  const [busyId, setBusyId] = useState(null);

  const [update, updating] = useSaveOp(updateEmployeePermissions);
  const [reset, resetting] = useSaveOp(resetEmployeePermissions);
  const busy = updating || resetting;
  const [saveMenu, savingMenu] = useSaveOp(setMenuAccess);
  const [giveAll, setGiveAll] = useState(false);

  useEffect(() => {
    dispatch(fetchPermissions({ search: query }));
  }, [dispatch, query]);

  const keysOf = (row) => (row.isAdmin ? row.permissions : drafts[row.id] ?? row.permissions);
  const setKeys = (id, keys) => setDrafts((current) => ({ ...current, [id]: keys }));
  const dropDraft = (id) => setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => Number(key) !== id)));

  const toggle = (row, key) => {
    const keys = keysOf(row);
    setKeys(row.id, keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]);
  };

  const save = (row) => {
    setBusyId(row.id);
    update({ empId: row.id, permissions: keysOf(row) });
  };

  const restore = (row) => {
    setBusyId(row.id);
    reset({ empId: row.id }, () => dropDraft(row.id));
  };

  const permissionColumns = Object.entries(GROUPS).flatMap(([group, keys]) =>
    keys.map((key) => ({
      key,
      className: "text-center",
      header: (
        <span className="block w-20 whitespace-normal">
          <span className="block text-[10px] text-primary">{group}</span>
          {PERMISSION_LABELS[key]}
        </span>
      ),
      render: (row) => (
        <input
          type="checkbox"
          className="size-4 accent-primary"
          aria-label={`${row.name}: ${PERMISSION_LABELS[key]}`}
          checked={keysOf(row).includes(key)}
          disabled={row.isAdmin}
          onChange={() => toggle(row, key)}
        />
      ),
    })),
  );

  const menuColumn = {
    key: "menu",
    header: <span className="block w-24 whitespace-normal">Menu (HR → Attendance)</span>,
    className: "text-center",
    render: (row) => (
      <button
        type="button"
        role="switch"
        aria-checked={row.menuAccess}
        aria-label={`${row.name}: Attendance menu`}
        disabled={savingMenu}
        onClick={() => saveMenu({ empIds: [row.id], enabled: !row.menuAccess })}
        className={`relative inline-block h-5 w-9 rounded-full transition-colors disabled:opacity-50 ${row.menuAccess ? "bg-primary" : "bg-border"}`}
      >
        <span className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform ${row.menuAccess ? "translate-x-4" : ""}`} />
      </button>
    ),
  };

  const columns = [
    menuColumn,
    {
      key: "name",
      header: "Employee",
      className: "sticky left-0 z-10 bg-surface", // right scroll par bhi naam dikhe
      render: (row) => (
        <div className="min-w-28">
          <p className="font-medium text-heading">{row.name}</p>
          <p className="mb-1 text-xs">{[row.username, row.dept].filter(Boolean).join(" · ")}</p>
          <Badge tone={SOURCES[row.source]?.tone}>{SOURCES[row.source]?.label ?? row.source}</Badge>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => {
        if (row.isAdmin) return <span className="whitespace-nowrap text-success">Full access</span>;
        const dirty = !same(keysOf(row), row.permissions);
        return (
          <div className="flex w-40 flex-wrap items-center gap-2">
            <Select
              className="w-full"
              inputClassName="py-1"
              placeholder="Preset"
              value=""
              options={PRESET_OPTIONS}
              onChange={(e) => e.target.value && setKeys(row.id, [...PRESETS[e.target.value].keys])}
            />
            <Button size="sm" loading={updating && busyId === row.id} disabled={!dirty || busy} onClick={() => save(row)}>Save</Button>
            <Button
              size="sm"
              variant="outline"
              loading={resetting && busyId === row.id}
              // sirf is screen se save kiya hua hi reset ho sakta hai
              disabled={(row.source !== "ATTENDANCE_TABLE" && !dirty) || busy}
              onClick={() => (row.source === "ATTENDANCE_TABLE" ? restore(row) : dropDraft(row.id))}
            >
              Reset to default
            </Button>
          </div>
        );
      },
    },
    ...permissionColumns,
  ];

  return (
    <section className="card">
      <div className="card-header">
        <h5 className="text-base">Permissions</h5>
        <Button size="sm" icon="bx-menu" loading={savingMenu} onClick={() => setGiveAll(true)}>Sab employees ko Attendance menu do</Button>
        <Input type="search" placeholder="Search name / username" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <p className="px-5 pt-3 text-xs">
        Menu dikhne ke liye yeh On hona chahiye. Andar kaun se tabs dikhenge, woh neeche ki permissions tay karti hain. Employee ko re-login ke baad menu
        dikhega.
      </p>
      <p className="px-5 pt-1 text-xs">Checkbox badalne ke baad us row ka Save dabayein. Employee ko dobara login karne par naye tabs dikhenge.</p>
      <ResourceTable resourceKey="permissions" columns={columns} rows={data?.employees ?? []} loading={loading && !data} pageSize={10} emptyText="Koi employee nahi mila" />
      <ConfirmModal
        open={giveAll}
        title="Attendance menu sabko dein"
        message="Saare active employees ke HR menu mein Attendance jud jaayega. Unki baaki permissions waisi hi rahengi."
        confirmLabel="Sabko dein"
        cancelLabel="Wapas"
        confirmVariant="primary"
        loading={savingMenu}
        onConfirm={() => saveMenu({ all: true, enabled: true }, () => setGiveAll(false))}
        onClose={() => setGiveAll(false)}
      />
    </section>
  );
}
