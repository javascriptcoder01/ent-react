import { useSearchParams } from "react-router-dom";
import EmptyState from "@/components/feedback/EmptyState";
import EmployeePicker from "../components/EmployeePicker";
import EmployeeSummary from "../components/EmployeeSummary";
import ExtraDetailsForm from "../components/ExtraDetailsForm";

export default function EmployeeDetailsPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get("id");

  return (
    <>
      <EmployeePicker value={id} onChange={(next) => next && setParams({ id: next })} />
      {id ? (
        <>
          <EmployeeSummary id={id} />
          <ExtraDetailsForm employeeId={id} />
        </>
      ) : (
        <EmptyState message="Select an employee to manage additional details" icon="bx-user" />
      )}
    </>
  );
}
