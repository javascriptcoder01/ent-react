import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import InlineSelect from "@/components/common/InlineSelect";
import Input from "@/components/common/Input";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { useForm } from "@/hooks/useForm";
import { FOLLOWUP_COLORS, FOLLOWUP_STATUSES } from "@/utils/constants";
import { formatDateTime, toIsoDateTime } from "@/utils/formatters";

const EMPTY = { nextFollowUpTime: "", remark: "" };

// api: clientApi or leadApi (same follow-up methods)
export default function FollowUpPanel({ recordId, api }) {
  const { data, loading, error, reload } = useAsync(() => api.followUps(recordId), [recordId], []);
  const { bind, values, reset } = useForm(EMPTY);
  const [run, saving] = useAction();

  const submit = async (event) => {
    event.preventDefault();
    const payload = { ...values, nextFollowUpTime: toIsoDateTime(values.nextFollowUpTime) };
    if (await run(() => api.saveFollowUp(recordId, payload), { success: (r) => r.message })) {
      reset();
      reload();
    }
  };

  const columns = [
    { key: "nextFollowUpTime", header: "Follow Up Time", render: (f) => formatDateTime(f.nextFollowUpTime) },
    { key: "remark", header: "Remark", render: (f) => f.remark || "-" },
    { key: "empName", header: "Employee" },
    {
      key: "status",
      header: "Status",
      render: (f) => (
        <InlineSelect
          label="Follow-up status"
          value={f.status}
          options={FOLLOWUP_STATUSES}
          disabled={new Date(f.nextFollowUpTime) < new Date()}
          success="Status updated"
          onSave={(status) => api.setFollowUpStatus(f.id, status)}
          style={(status) => ({ backgroundColor: FOLLOWUP_COLORS[status] })}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="grid items-end gap-3 md:grid-cols-[16rem_1fr_auto]">
        <Input label="Next Follow Up Time" type="datetime-local" required {...bind("nextFollowUpTime")} />
        <Input label="Remark" {...bind("remark")} />
        <Button type="submit" loading={saving}>Save</Button>
      </form>
      <DataTable columns={columns} rows={data} loading={loading} error={error} emptyText="No follow-ups yet" />
    </div>
  );
}
