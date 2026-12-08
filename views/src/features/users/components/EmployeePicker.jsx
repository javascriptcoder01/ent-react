import { Select } from "@/components/common/Input";
import { useEmployees } from "@/hooks/useEmployees";

export default function EmployeePicker({ value, onChange, disabled, label = "Select Employee", className = "max-w-sm" }) {
  const { employees } = useEmployees();
  return (
    <Select
      label={label}
      className={className}
      placeholder="-- Select Employee --"
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value, employees.find((emp) => String(emp.id) === e.target.value))}
      options={employees.map((emp) => ({ value: String(emp.id), label: `${emp.name} (${emp.username})` }))}
    />
  );
}
