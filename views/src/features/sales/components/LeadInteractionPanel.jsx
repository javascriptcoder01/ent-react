import { leadApi } from "@/api/services/sales.api";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import InteractionFields from "@/components/tracking/InteractionFields";
import OutcomeBadge from "@/components/tracking/OutcomeBadge";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { useForm } from "@/hooks/useForm";
import { formatDateTime, toIsoDateTime } from "@/utils/formatters";
import { toast } from "@/utils/toast";

const EMPTY = { interaction_type: "phone", interaction_date: "", outcome: "", notes: "" };

export default function LeadInteractionPanel({ leadId }) {
  const { data, loading, error, reload } = useAsync(() => leadApi.interactions(leadId), [leadId], []);
  const { values, bind, reset } = useForm(EMPTY);
  const [run, saving] = useAction();

  const submit = async (event) => {
    event.preventDefault();
    if (!values.interaction_date || !values.outcome) return toast.error("Interaction date and outcome are required");
    const payload = { ...values, lead_id: leadId, interaction_date: toIsoDateTime(values.interaction_date) };
    if (await run(() => leadApi.saveInteraction(payload), { success: (r) => r.message })) {
      reset();
      reload();
    }
  };

  const columns = [
    { key: "interaction_date", header: "Date", render: (i) => formatDateTime(i.interaction_date) },
    { key: "interaction_type", header: "Type" },
    { key: "notes", header: "Notes", render: (i) => i.notes || "-" },
    { key: "outcome", header: "Outcome", render: (i) => <OutcomeBadge outcome={i.outcome} /> },
    { key: "empName", header: "Employee", render: (i) => `${i.empName ?? ""} (${i.username ?? ""})` },
  ];

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <InteractionFields bind={bind} />
        </div>
        <Button type="submit" className="mt-4" loading={saving}>Save Interaction</Button>
      </form>
      <DataTable columns={columns} rows={data} loading={loading} error={error} emptyText="No interactions yet" />
    </div>
  );
}
