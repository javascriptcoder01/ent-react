import { userApi } from "@/api/services/user.api";
import Card from "@/components/common/Card";
import DetailList from "@/components/common/DetailList";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";

export default function EmployeeSummary({ id }) {
  const { data: employee, error } = useAsync(() => (id ? userApi.byId(id) : null), [id]);

  return (
    <Card title="Employee Details">
      <ErrorMessage message={error} />
      <DetailList items={[["Name", employee?.name], ["Username", employee?.username], ["Department", employee?.dept], ["Designation", employee?.desg]]} />
    </Card>
  );
}
