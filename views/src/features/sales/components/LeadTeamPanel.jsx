import { staffApi } from "@/api/services/marketing.api";
import { leadApi } from "@/api/services/sales.api";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import Input, { Select } from "@/components/common/Input";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { useForm } from "@/hooks/useForm";
import { formatDate } from "@/utils/formatters";
import { toast } from "@/utils/toast";

const EMPTY = { team_member_username: "", role: "" };

export default function LeadTeamPanel({ leadId }) {
  const { data, loading, error, reload } = useAsync(() => leadApi.team(leadId), [leadId], []);
  const { data: staff } = useAsync(staffApi.options, [], []);
  const { values, bind, reset } = useForm(EMPTY);
  const [run, busy] = useAction();

  const submit = async (event) => {
    event.preventDefault();
    const member = staff.find((s) => s.username === values.team_member_username);
    if (!member || !values.role.trim()) return toast.error("Select a team member and enter a role");
    const payload = { ...values, lead_id: leadId, team_member_name: member.name };
    if (await run(() => leadApi.assignTeam(payload), { success: (r) => r.message })) {
      reset();
      reload();
    }
  };

  const remove = async (assignment) => {
    if (!window.confirm(`Remove ${assignment.team_member_name} from this lead?`)) return;
    if (await run(() => leadApi.removeTeam(leadId, assignment.id), { success: (r) => r.message })) reload();
  };

  const columns = [
    { key: "team_member_name", header: "Name" },
    { key: "team_member_username", header: "Username" },
    { key: "role", header: "Role" },
    { key: "createdAt", header: "Assigned On", render: (a) => formatDate(a.createdAt) },
    { key: "actions", header: "Actions", render: (a) => <Button variant="icon" icon="bx-trash" aria-label="Remove member" disabled={busy} onClick={() => remove(a)} /> },
  ];

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="grid items-end gap-3 md:grid-cols-[1fr_1fr_auto]">
        <Select label="Team Member" placeholder="Select" options={staff.map((s) => ({ value: s.username, label: `${s.name} (${s.username})` }))} {...bind("team_member_username")} />
        <Input label="Role" {...bind("role")} />
        <Button type="submit" loading={busy}>Assign</Button>
      </form>
      <DataTable columns={columns} rows={data} loading={loading} error={error} emptyText="No team members assigned" />
    </div>
  );
}
