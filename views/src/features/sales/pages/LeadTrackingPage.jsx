import { useSearchParams } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import { leadApi } from "@/api/services/sales.api";
import Badge from "@/components/common/Badge";
import Card from "@/components/common/Card";
import DetailList from "@/components/common/DetailList";
import Loader from "@/components/common/Loader";
import Tabs from "@/components/common/Tabs";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import FollowUpPanel from "@/components/tracking/FollowUpPanel";
import ClientDetails from "@/features/marketing/components/ClientDetails";
import { useAsync } from "@/hooks/useAsync";
import { useLocations } from "@/hooks/useLocations";
import { LEAD_STATUS_TONES, PRIORITY_TONES } from "@/utils/constants";
import { formatDate, formatDateTime, titleCase } from "@/utils/formatters";
import LeadInteractionPanel from "../components/LeadInteractionPanel";
import LeadTeamPanel from "../components/LeadTeamPanel";
import QuotationPanel from "../components/QuotationPanel";

async function loadLead(id) {
  const lead = await leadApi.byId(id);
  // the lead stays usable even if its client record cannot be read
  const client = await clientApi.byId(lead.client_id).catch(() => null);
  return { lead, client };
}

export default function LeadTrackingPage() {
  const [params] = useSearchParams();
  const id = params.get("id");
  const { stateName } = useLocations();
  const { data, loading, error } = useAsync(() => loadLead(id), [id]);

  if (loading) return <Loader />;
  if (!data) return <ErrorMessage message={error || "Lead not found"} />;

  const { lead, client } = data;

  return (
    <>
      <Card
        title={`Lead #${lead.id}${client ? ` — ${client.clientName}` : ""}`}
        actions={
          <>
            <Badge tone={LEAD_STATUS_TONES[lead.lead_status]}>{titleCase(lead.lead_status)}</Badge>
            <Badge tone={PRIORITY_TONES[lead.priority]}>{lead.priority}</Badge>
          </>
        }
      >
        <DetailList
          items={[
            ["Event Type", titleCase(lead.event_type)],
            ["Venue", lead.venue],
            ["Event Date", formatDate(lead.event_date)],
            ["State & City", `${stateName(lead.state)}, ${lead.city || "N/A"}`],
            ["People Count", lead.people_count],
            ["Source", titleCase(lead.lead_source)],
            ["Next Follow-up", formatDateTime(lead.next_followup)],
            ["Last Follow-up", formatDateTime(lead.last_followup)],
            ["Requirement", lead.requirement],
            ["Additional Details", lead.additional_details],
            ["Created By", lead.createdBy],
          ]}
        />
      </Card>
      {client && (
        <Card title="Client Details">
          <ClientDetails client={client} />
        </Card>
      )}
      <div className="card">
        <Tabs
          tabs={[
            { id: "followup", label: "Follow Up", content: <FollowUpPanel recordId={id} api={leadApi} /> },
            { id: "interactions", label: "Interactions", content: <LeadInteractionPanel leadId={id} /> },
            { id: "quotations", label: "Quotations", content: <QuotationPanel leadId={id} /> },
            { id: "team", label: "Team", content: <LeadTeamPanel leadId={id} /> },
          ]}
        />
      </div>
    </>
  );
}
