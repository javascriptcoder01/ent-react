import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { userApi } from "@/api/services/user.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DetailList from "@/components/common/DetailList";
import { useAction } from "@/hooks/useAction";
import { useEmployees } from "@/hooks/useEmployees";
import { PERMISSION_MODULES } from "@/routes/routeConfig";
import { getErrorMessage } from "@/utils/errorHandler";
import { parseJson } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import EmployeePicker from "../components/EmployeePicker";

const allIds = (module) => module.subItems.map((s) => s.id);
const isFull = (selected, module) => module.subItems.every((s) => selected[module.id]?.includes(s.id));

export default function PermissionsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const fixedId = params.get("id");
  const { employees } = useEmployees();
  const [employeeId, setEmployeeId] = useState(fixedId ?? "");
  const [selected, setSelected] = useState({});
  const [loadedFor, setLoadedFor] = useState(null);
  const [run, saving] = useAction();
  const employee = employees.find((e) => String(e.id) === employeeId);

  useEffect(() => {
    setSelected({});
    setLoadedFor(null);
    if (!employeeId) return undefined;
    let active = true;
    userApi
      .permissions(employeeId)
      .then((value) => {
        if (!active) return;
        setSelected(parseJson(value, {}));
        setLoadedFor(employeeId);
      })
      .catch((error) => toast.error(getErrorMessage(error, "Could not load permissions")));
    return () => {
      active = false;
    };
  }, [employeeId]);

  const setModule = (module, ids) => setSelected((c) => ({ ...c, [module.id]: ids }));

  const toggleItem = (module, id) => {
    const current = selected[module.id] ?? [];
    setModule(module, current.includes(id) ? current.filter((i) => i !== id) : [...current, id]);
  };

  const toggleAll = () =>
    setSelected((c) => Object.fromEntries(PERMISSION_MODULES.map((m) => [m.id, isFull(c, m) ? [] : allIds(m)])));

  const submit = async (event) => {
    event.preventDefault();
    const permissions = Object.fromEntries(
      PERMISSION_MODULES.map((m) => [m.id, allIds(m).filter((id) => selected[m.id]?.includes(id))]).filter(([, ids]) => ids.length),
    );
    await run(() => userApi.savePermissions(employeeId, permissions), { success: "Permissions updated successfully!", failure: "Error updating permissions" });
  };

  return (
    <Card title="Employee Access Permissions">
      <form onSubmit={submit} className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <EmployeePicker value={employeeId} disabled={Boolean(fixedId)} onChange={setEmployeeId} className="min-w-72 flex-1" />
          <Button variant="outline" onClick={toggleAll}>Toggle All Modules</Button>
        </div>
        {employee && <DetailList className="grid-cols-3" items={[["Name", employee.name], ["Position", employee.desg], ["Department", employee.dept]]} />}
        <div className="grid gap-4 md:grid-cols-2">
          {PERMISSION_MODULES.map((module) => (
            <fieldset key={module.id} className="rounded-lg bg-body p-4">
              <label className="flex items-center gap-2 font-semibold text-heading">
                <input type="checkbox" checked={isFull(selected, module)} onChange={(e) => setModule(module, e.target.checked ? allIds(module) : [])} />
                {module.name}
              </label>
              <div className="mt-2 space-y-1 pl-6">
                {module.subItems.map((sub) => (
                  <label key={sub.id} className="flex items-center gap-2">
                    <input type="checkbox" checked={selected[module.id]?.includes(sub.id) ?? false} onChange={() => toggleItem(module, sub.id)} />
                    {sub.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="flex justify-center gap-3">
          <Button type="submit" loading={saving} disabled={!employeeId || loadedFor !== employeeId}>Save Permissions</Button>
          <Button variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}
