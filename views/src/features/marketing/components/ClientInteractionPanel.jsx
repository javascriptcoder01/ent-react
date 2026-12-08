import { clientApi } from "@/api/services/marketing.api";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import { Select } from "@/components/common/Input";
import InteractionFields from "@/components/tracking/InteractionFields";
import OutcomeBadge from "@/components/tracking/OutcomeBadge";
import LeadFields from "@/features/sales/components/LeadFields";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { useForm } from "@/hooks/useForm";
import { formatDateTime, toIsoDateTime } from "@/utils/formatters";
import { toast } from "@/utils/toast";

const LEAD_NAMES = { state: "state", city: "city", priority: "priority" };
const EMPTY = {
  interaction_type: "phone", interaction_date: "", outcome: "", notes: "", leadGenerated: "No",
  event_type: "travel", state: "", city: "", venue: "", event_date: "", requirement: "", people_count: "",
  lead_source: "call", lead_status: "new", priority: "medium", next_followup: "", additional_details: "",
};
const LEAD_REQUIRED = ["event_type", "state", "venue", "event_date", "lead_source", "lead_status", "priority", "next_followup"];

export default function ClientInteractionPanel({ clientId, onLeadCreated }) {
  const { data, loading, error, reload } = useAsync(() => clientApi.interactions(clientId), [clientId], []);
  const { values, setValues, bind, reset } = useForm(EMPTY);
  const [run, saving] = useAction();
  const withLead = values.leadGenerated === "Yes";

  const submit = async (event) => {
    event.preventDefault();
    if (!values.interaction_date || !values.outcome) return toast.error("Interaction date and outcome are required");
    if (withLead && LEAD_REQUIRED.some((name) => !values[name])) return toast.error("Please fill all required lead fields");
    const payload = {
      ...values,
      client_id: clientId,
      interaction_date: toIsoDateTime(values.interaction_date),
      next_followup: toIsoDateTime(values.next_followup),
    };
    if (await run(() => clientApi.saveInteraction(payload), { success: (r) => r.message })) {
      reset();
      reload();
      if (withLead) onLeadCreated();
    }
  };

  const columns = [
    { key: "interaction_date", header: "Date", render: (i) => formatDateTime(i.interaction_date) },
    {
      key: "leadGenerated",
      header: "Lead Generated",
      render: (i) => (
        <span className="flex items-center gap-2">
          {i.leadGenerated || "No"}
          {i.lead_no ? <IconLink solid to={`/sales/track-lead?id=${i.lead_no}`} icon="bx-map" label="Track lead" /> : null}
        </span>
      ),
    },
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
          <Select label="Lead Generated" className="md:col-span-4" options={[{ value: "No", label: "No" }, { value: "Yes", label: "Yes" }]} {...bind("leadGenerated")} />
          {withLead && <LeadFields names={LEAD_NAMES} values={values} setValues={setValues} bind={bind} />}
        </div>
        <Button type="submit" className="mt-4" loading={saving}>Save Interaction</Button>
      </form>
      <DataTable columns={columns} rows={data} loading={loading} error={error} emptyText="No interactions yet" />
    </div>
  );
}
