import { useSearchParams } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import { leadApi } from "@/api/services/sales.api";
import Badge from "@/components/common/Badge";
import Loader from "@/components/common/Loader";
import Tabs from "@/components/common/Tabs";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import FollowUpPanel from "@/components/tracking/FollowUpPanel";
import { useAsync } from "@/hooks/useAsync";
import { useLocations } from "@/hooks/useLocations";
import { CONTACT_TIMES, LEAD_STATUS_TONES, PRIORITY_TONES } from "@/utils/constants";
import { formatDate, formatDateTime, parseJsonArray, titleCase } from "@/utils/formatters";
import LeadInteractionPanel from "../components/LeadInteractionPanel";
import LeadTeamPanel from "../components/LeadTeamPanel";
import QuotationPanel from "../components/QuotationPanel";

async function loadLead(id) {
  const lead = await leadApi.byId(id);
  // the lead stays usable even if its client record cannot be read
  const client = await clientApi.byId(lead.client_id).catch(() => null);
  return { lead, client };
}

const shown = (value) => value || value === 0;

const LABEL_CELL = "bg-body/70 px-4 py-2.5 text-left align-top text-xs font-semibold tracking-wide text-heading uppercase";
const VALUE_CELL = "px-4 py-2.5 align-top break-words text-heading";
const valueOf = (value) => (shown(value) ? value : <span className="text-text">N/A</span>);

// Label / value table on a light background (one pair per row)
function InfoTable({ title, icon, rows }) {
  return (
    <section className="card overflow-hidden" aria-label={title}>
      <div className="flex items-center gap-2 border-b border-border bg-primary-soft/40 px-5 py-3.5">
        <i className={`bx ${icon} text-lg text-primary`} aria-hidden="true" />
        <h5 className="text-base">{title}</h5>
      </div>
      <table className="w-full table-fixed text-sm">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-b border-border last:border-b-0">
              <th scope="row" className={`w-36 sm:w-44 ${LABEL_CELL}`}>{label}</th>
              <td className={VALUE_CELL}>{valueOf(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// Label / value cells in rows and columns: 1 column on phones, 2 / 3 / 4 as the screen grows.
// rows: [label, value, long?]; long = takes two cells (sm and up) for longer text.
// -mr-px / -mb-px hide the cell borders that would sit on the card's outer edge.
function InfoGrid({ title, icon, rows }) {
  return (
    <section className="card overflow-hidden" aria-label={title}>
      <div className="flex items-center gap-2 border-b border-border bg-primary-soft/40 px-5 py-3.5">
        <i className={`bx ${icon} text-lg text-primary`} aria-hidden="true" />
        <h5 className="text-base">{title}</h5>
      </div>
      <dl className="-mr-px -mb-px grid grid-cols-1 text-sm sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rows.map(([label, value, long]) => (
          <div key={label} className={`min-w-0 border-r border-b border-border px-4 py-3 ${long ? "sm:col-span-2" : ""}`}>
            <dt className="text-xs font-semibold tracking-wide text-text uppercase">{label}</dt>
            <dd className="mt-1 break-words text-heading">{valueOf(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Fact({ icon, label, value, tone }) {
  return (
    <div className={`flex min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 ${tone}`}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface text-lg" aria-hidden="true">
        <i className={`bx ${icon}`} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium tracking-wide text-text uppercase">{label}</p>
        <p className="truncate font-semibold text-heading">{shown(value) ? value : "N/A"}</p>
      </div>
    </div>
  );
}

const tabLabel = (icon, text) => (
  <span className="inline-flex items-center gap-1.5">
    <i className={`bx ${icon} text-base`} aria-hidden="true" />
    {text}
  </span>
);

export default function LeadTrackingPage() {
  const [params] = useSearchParams();
  const id = params.get("id");
  const { stateName } = useLocations();
  const { data, loading, error } = useAsync(() => loadLead(id), [id]);

  if (loading) return <Loader />;
  if (!data) return <ErrorMessage message={error || "Lead not found"} />;

  const { lead, client } = data;
  const pocs = client ? parseJsonArray(client.pocDetails) : [];
  const services = client ? parseJsonArray(client.serviceDetails) : [];

  const leadRows = [
    ["Event Type", titleCase(lead.event_type)],
    ["Venue", lead.venue],
    ["Event Date", formatDate(lead.event_date)],
    ["State & City", `${stateName(lead.state)}, ${lead.city || "N/A"}`],
    ["People Count", lead.people_count],
    ["Source", titleCase(lead.lead_source)],
    ["Next Follow-up", formatDateTime(lead.next_followup)],
    ["Last Follow-up", formatDateTime(lead.last_followup)],
    ["Requirement", lead.requirement, true],
    ["Additional Details", lead.additional_details, true],
    ["Created By", lead.createdBy],
  ];

  const clientRows = client
    ? [
      ["Client Name", client.clientName],
      ["Client Type", titleCase(client.clientType)],
      ["Primary Phone", client.phoneNumber],
      ["Secondary Phone", client.secondaryPhone],
      ["Email", client.email],
      ["Registration Date", formatDate(client.registrationDate)],
      ["Category", titleCase(client.clientCategory)],
      ["Source", titleCase(client.clientSource)],
      ["Preferred Contact", titleCase(client.preferredContact)],
      ["Preferred Time", CONTACT_TIMES.find((t) => t.value === client.preferredTime)?.label ?? "Any Time"],
      ["GST Number", client.gstNumber],
      ["PAN Number", client.panNumber],
      ["Address", [client.address1, client.address2].filter(Boolean).join(", ")],
      ["State & City", `${stateName(client.state)}, ${client.city || "N/A"}`],
      ["Postal Code", client.postalCode],
      ["Internal Notes", client.internalNotes],
      ["Point of Contact", pocs.length ? pocs.map((p, i) => <div key={i}>{p.name} {p.designation && `(${p.designation})`} {p.contact}</div>) : null],
      ["Previous Services", services.length ? services.map((s, i) => <div key={i}>{s.service} — {formatDate(s.serviceDate)}</div>) : null],
    ]
    : [];

  return (
    <>
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-primary-soft/40 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-xl text-white" aria-hidden="true">
              <i className="bx bx-target-lock" />
            </span>
            <div className="min-w-0">
              <h4 className="truncate text-lg">
                Lead #{lead.id}
                {client ? ` — ${client.clientName}` : ""}
              </h4>
              <p className="text-xs">
                Created by {lead.createdBy || "N/A"}
                {client?.phoneNumber ? ` · ${client.phoneNumber}` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={LEAD_STATUS_TONES[lead.lead_status]}>{titleCase(lead.lead_status)}</Badge>
            <Badge tone={PRIORITY_TONES[lead.priority]}>{lead.priority}</Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <Fact icon="bx-party" label="Event Type" value={titleCase(lead.event_type)} tone="bg-primary-soft/50 text-primary" />
          <Fact icon="bx-calendar-event" label="Event Date" value={formatDate(lead.event_date)} tone="bg-info/10 text-info" />
          <Fact icon="bx-alarm" label="Next Follow-up" value={formatDateTime(lead.next_followup)} tone="bg-warning/10 text-warning" />
          <Fact icon="bx-group" label="People Count" value={lead.people_count} tone="bg-success/10 text-success" />
        </div>
      </section>

      <InfoGrid title="Lead Details" icon="bx-detail" rows={leadRows} />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {client && (
          <div className="min-w-0 xl:col-span-5">
            <InfoTable title="Client Details" icon="bx-user" rows={clientRows} />
          </div>
        )}

        <section className={`card min-w-0 overflow-hidden ${client ? "xl:col-span-7" : "xl:col-span-12"}`} aria-label="Lead activity">
          <div className="flex items-center gap-2 border-b border-border bg-primary-soft/40 px-5 py-3.5">
            <i className="bx bx-pulse text-lg text-primary" aria-hidden="true" />
            <h5 className="text-base">Lead Activity</h5>
          </div>
          <Tabs
            tabs={[
              { id: "followup", label: tabLabel("bx-calendar-check", "Follow Up"), content: <FollowUpPanel recordId={id} api={leadApi} /> },
              { id: "interactions", label: tabLabel("bx-conversation", "Interactions"), content: <LeadInteractionPanel leadId={id} /> },
              { id: "quotations", label: tabLabel("bx-receipt", "Quotations"), content: <QuotationPanel leadId={id} /> },
              { id: "team", label: tabLabel("bx-group", "Team"), content: <LeadTeamPanel leadId={id} /> },
            ]}
          />
        </section>
      </div>
    </>
  );
}
