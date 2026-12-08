import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { campaignApi } from "@/api/services/marketing.api";
import IconLink from "@/components/common/IconLink";
import { WaBadge } from "@/features/whatsapp/components/WaUi";
import { useAsync } from "@/hooks/useAsync";
import { downloadCsv, formatDateTime, titleCase } from "@/utils/formatters";
import { EMAIL_STATUSES, emailCounts, emailMessages } from "../../emailReport";
import { sampleReport, USE_SAMPLE_REPORT } from "../../sampleReport";
import { useCampaignReports } from "../../useCampaignReports";
import CampaignDetails from "./CampaignDetails";
import CampaignProgressCard from "./CampaignProgressCard";
import ProgressBar from "./ProgressBar";

const NOTE = "Campaign runs are real. Delivered / Opened / Bounced come from the Mailchimp report of each campaign.";
const SAMPLE_NOTE = "Campaign runs are real. Delivered / Opened / Bounced counts are SAMPLE data until the Mailchimp report API is reconnected";
const statusTone = (status) => (status === "finished" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700");
const delivered = (counts) => counts.total - counts.bounced;

export default function EmailCampaignProgress({ selectedId, onSelect }) {
  const navigate = useNavigate();
  const { data: runs, loading, error } = useAsync(campaignApi.list, [], []);
  const { reports, load, retry } = useCampaignReports();
  const [exporting, setExporting] = useState(false);

  // A failed report is replaced by clearly marked sample data
  const withSample = (run, result) => (USE_SAMPLE_REPORT && result?.error ? { data: sampleReport(run), sample: true, reason: result.error } : result);
  const reportFor = (run) => withSample(run, reports[run.campaignId]);
  const sampleRun = runs.find((r) => reportFor(r)?.sample);

  const selected = runs.find((r) => r.id === selectedId);
  const report = selected && reportFor(selected);
  const counts = emailCounts(report?.data);
  const messages = emailMessages(report?.data);

  const selectedCampaign = selected?.campaignId;
  useEffect(() => {
    if (selectedCampaign) load(selectedCampaign);
  }, [selectedCampaign, load]);

  const view = (run) => {
    retry(run.campaignId);
    onSelect(run.id);
  };

  const exportList = async (rows) => {
    setExporting(true);
    const results = await Promise.all(rows.map((r) => load(r.campaignId)));
    downloadCsv(
      "email-campaigns.csv",
      ["ID", "Campaign ID", "Batch ID", "Total", "Delivered", "Opened", "Bounced", "Status", "Done By", "Created At", "Report Data"],
      rows.map((r, i) => {
        const result = withSample(r, results[i]);
        const c = emailCounts(result.data);
        const source = result.sample ? "SAMPLE" : c ? "Mailchimp" : "Unavailable";
        return [r.id, r.campaignId, r.batchId, c?.total, c && delivered(c), c?.opened, c?.bounced, r.batchStatus, r.doneBy, formatDateTime(r.createdAt), source];
      }),
    );
    setExporting(false);
  };

  const exportReport = (rows) =>
    downloadCsv(
      `email-campaign-${selected.campaignId}${report?.sample ? "-SAMPLE" : ""}.csv`,
      ["Email", "Status", "Updated At", "Error", "Report Data"],
      rows.map((r) => [r.email, r.status, r.updatedAt, r.error, report?.sample ? "SAMPLE" : "Mailchimp"]),
    );

  // A cell that needs the report: shows — until it is available
  const fromReport = (render) => (run) => {
    const c = emailCounts(reportFor(run)?.data);
    return c ? render(c) : "—";
  };

  const columns = [
    { key: "id", header: "ID" },
    {
      key: "campaign",
      header: "Campaign",
      render: (r) => (
        <>
          <span className="block font-medium text-heading">Campaign {r.campaignId}</span>
          <span className="text-xs">Batch {r.batchId} · Mailchimp</span>
        </>
      ),
    },
    {
      key: "progress",
      header: "Progress",
      render: (r) => {
        const result = reportFor(r);
        const c = emailCounts(result?.data);
        return (
          <div className="min-w-48 space-y-1">
            <ProgressBar statuses={EMAIL_STATUSES} counts={c ?? {}} total={c?.total} />
            <p className={`text-xs ${result?.error ? "text-danger" : ""}`} title={result?.error}>
              {c ? `${c.total} / ${c.total} processed (100%)` : result ? "Report unavailable" : "Loading report…"}
              {result?.sample && <span className="ml-1 font-semibold text-warning" title={result.reason}>· Sample</span>}
            </p>
          </div>
        );
      },
    },
    { key: "delivered", header: "Delivered", render: fromReport(delivered) },
    { key: "opened", header: "Opened", render: fromReport((c) => c.opened) },
    { key: "bounced", header: "Bounced", render: fromReport((c) => <span className={c.bounced ? "text-danger" : ""}>{c.bounced}</span>) },
    { key: "batchStatus", header: "Status", render: (r) => <WaBadge className={statusTone(r.batchStatus)}>{titleCase(r.batchStatus)}</WaBadge> },
    { key: "doneBy", header: "Done By" },
    { key: "createdAt", header: "Created At", render: (r) => formatDateTime(r.createdAt) },
    {
      key: "actions",
      header: "Actions",
      render: (r) => (
        <div className="flex gap-2">
          <button type="button" className="btn btn-primary btn-sm" title="View progress" aria-label="View progress" onClick={() => view(r)}>
            <i className="bx bx-show" />
          </button>
          <IconLink to={`/marketing/CampaignReport?id=${encodeURIComponent(r.campaignId)}`} icon="bx-map" label="Full report" />
        </div>
      ),
    },
  ];

  const partial = counts && messages.length < counts.total;

  return (
    <CampaignProgressCard
      title="Email Campaign Progress"
      note={sampleRun ? `${SAMPLE_NOTE} (${reportFor(sampleRun).reason}).` : NOTE}
      columns={columns}
      rows={runs}
      loading={loading}
      error={error}
      searchText={(r) => [r.id, r.campaignId, r.batchId, r.batchStatus, r.doneBy].join(" ")}
      onPageRows={(rows) => rows.forEach((r) => load(r.campaignId))}
      onExport={exportList}
      exporting={exporting}
      onNew={() => navigate("/marketing/campaigns?new=email")}
    >
      {selected && (
        <CampaignDetails
          key={selected.id}
          title={`Campaign ${selected.campaignId}`}
          icon="bx-envelope"
          subtitle={`Batch ${selected.batchId} · Mailchimp · by ${selected.doneBy} · ${formatDateTime(selected.createdAt)}`}
          badge={<WaBadge className={statusTone(selected.batchStatus)}>{titleCase(selected.batchStatus)}</WaBadge>}
          statuses={EMAIL_STATUSES}
          counts={counts ?? {}}
          total={counts?.total ?? 0}
          rows={messages}
          loading={!report}
          error={report?.error}
          warning={report?.sample ? `SAMPLE DATA: these counts and recipients are not real. Mailchimp error: ${report.reason}` : partial ? `The report lists ${messages.length} of ${counts.total} recipients. The totals above cover all of them; the table and its export cover only the listed ones.` : null}
          columns={[{ key: "email", header: "Email" }]}
          onExport={exportReport}
          onClose={() => onSelect(null)}
        />
      )}
    </CampaignProgressCard>
  );
}
