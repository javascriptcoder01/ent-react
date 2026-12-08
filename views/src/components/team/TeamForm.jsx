import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { teamApi } from "@/api/services/marketing.api";
import Card from "@/components/common/Card";
import FormActions from "@/components/common/FormActions";
import { Field, Select } from "@/components/common/Input";
import { useAction } from "@/hooks/useAction";
import { useEmployees } from "@/hooks/useEmployees";
import { useLocations } from "@/hooks/useLocations";
import { TEAM_CATEGORIES } from "@/utils/constants";
import { getErrorMessage } from "@/utils/errorHandler";
import { parseJsonArray } from "@/utils/formatters";
import { toast } from "@/utils/toast";

function CheckList({ options, selected, onChange, allLabel }) {
  const all = options.length > 0 && options.every((o) => selected.includes(o.value));
  const values = options.map((o) => o.value);
  const toggle = (value) => onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);

  return (
    <div className="rounded-md border border-border p-3">
      <label className="flex items-center gap-2 font-medium text-heading">
        <input type="checkbox" checked={all} onChange={() => onChange(all ? selected.filter((v) => !values.includes(v)) : [...new Set([...selected, ...values])])} />
        {allLabel}
      </label>
      <div className="mt-2 grid max-h-56 grid-cols-2 gap-1 overflow-y-auto md:grid-cols-4">
        {options.map((option) => (
          <label key={option.value} className="flex items-center gap-2">
            <input type="checkbox" checked={selected.includes(option.value)} onChange={() => toggle(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </div>
  );
}

// module: "marketing" | "sales"
export default function TeamForm({ module, title }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get("id");
  const api = useMemo(() => teamApi(module), [module]);
  const { employees } = useEmployees();
  const { states, citiesOf } = useLocations();
  const [member, setMember] = useState({ employee_id: "", emp_name: "", emp_username: "" });
  const [category, setCategory] = useState("");
  const [selectedStates, setStates] = useState([]);
  const [selectedCities, setCities] = useState([]);
  const [loaded, setLoaded] = useState(!id);
  const [run, saving] = useAction();

  useEffect(() => {
    if (!id) return;
    api
      .byId(id)
      .then((data) => {
        setMember({ employee_id: String(data.employee_id), emp_name: data.emp_name, emp_username: data.emp_username });
        setCategory(data.category ?? "");
        setStates(parseJsonArray(data.states));
        setCities(parseJsonArray(data.cities).map(String));
        setLoaded(true);
      })
      .catch((error) => toast.error(getErrorMessage(error, "Could not load the assignment")));
  }, [api, id]);

  const pickEmployee = (event) => {
    const employee = employees.find((e) => String(e.id) === event.target.value);
    setMember({ employee_id: event.target.value, emp_name: employee?.name ?? "", emp_username: employee?.username ?? "" });
  };

  const changeStates = (next) => {
    setStates(next);
    const allowed = new Set(next.flatMap((code) => citiesOf(code).map((c) => String(c.id))));
    setCities((current) => current.filter((c) => allowed.has(c)));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!member.employee_id || !category) return toast.error("Select an employee and a category");
    const payload = { ...member, category, states: selectedStates, cities: selectedCities };
    if (await run(() => api.save(id, payload), { success: (r) => r.message })) navigate(`/${module}/team`);
  };

  const employeeOptions = employees.map((e) => ({ value: String(e.id), label: `${e.name} (${e.username})` }));
  if (member.employee_id && !employeeOptions.some((o) => o.value === member.employee_id)) {
    employeeOptions.unshift({ value: member.employee_id, label: `${member.emp_name} (${member.emp_username})` });
  }

  return (
    <Card title={title}>
      <form onSubmit={submit} className="space-y-4">
        <div className="form-grid">
          <Select label="Employee" required placeholder="-- Select Employee --" className="md:col-span-6" options={employeeOptions} value={member.employee_id} onChange={pickEmployee} disabled={Boolean(id)} />
          <Select label="Category" required placeholder="Select Category" className="md:col-span-6" options={TEAM_CATEGORIES} value={category} onChange={(e) => setCategory(e.target.value)} />
        </div>
        <Field label="States">
          <CheckList allLabel="Select all states" options={states.map((s) => ({ value: s.stateCode, label: s.stateName }))} selected={selectedStates} onChange={changeStates} />
        </Field>
        {selectedStates.map((code) => (
          <Field key={code} label={`Cities in ${states.find((s) => s.stateCode === code)?.stateName ?? code}`}>
            <CheckList allLabel="Select all cities" options={citiesOf(code).map((c) => ({ value: String(c.id), label: c.cityName }))} selected={selectedCities} onChange={setCities} />
          </Field>
        ))}
        <FormActions saving={saving || !loaded} backTo={`/${module}/team`} />
      </form>
    </Card>
  );
}
