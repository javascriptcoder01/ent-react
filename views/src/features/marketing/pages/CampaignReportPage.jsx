import { useSearchParams } from "react-router-dom";
import { campaignApi } from "@/api/services/marketing.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import DetailList from "@/components/common/DetailList";
import Loader from "@/components/common/Loader";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { formatDateTime, titleCase } from "@/utils/formatters";

const emails = (list = []) => list.map((email) => ({ email }));
const EMAIL = [{ key: "email", header: "Email" }];

export default function CampaignReportPage() {
  const [params] = useSearchParams();
  const id = params.get("id");
  const { data, loading, error, reload } = useAsync(() => campaignApi.report(id), [id]);

  if (loading) return <Loader />;
  if (!data) return <ErrorMessage message={error || "Report not available"} />;

  const sections = [
    ["Recipients", EMAIL, emails(data.recipients)],
    ["Opens", [...EMAIL, { key: "count", header: "Opens" }, { key: "details", header: "Events", render: (o) => o.details?.length ?? 0 }], data.opens],
    ["Clicks", [{ key: "url", header: "URL", render: (c) => <span className="break-all">{c.url}</span> }, { key: "clicks", header: "Clicks" }], data.clicksSummary],
    ["Bounces", [...EMAIL, { key: "detail", header: "Detail" }, { key: "time", header: "Time", render: (b) => formatDateTime(b.time) }], data.bounces],
    ["Hard Bounces", EMAIL, emails(data.hardBounces)],
    ["Unsubscribed", EMAIL, emails(data.unsubscribed)],
  ];

  const summary = Object.entries(data.summary ?? {})
    .filter(([key]) => key !== "_links")
    .map(([key, value]) => [titleCase(key), value && typeof value === "object" ? <code className="text-xs">{JSON.stringify(value)}</code> : String(value ?? "")]);

  return (
    <>
      <Card title={`Campaign Report — ${id}`} actions={<Button icon="bx-refresh" onClick={reload}>Refresh</Button>}>
        <DetailList items={summary} className="grid-cols-1 md:grid-cols-3" />
      </Card>
      {sections.map(([title, columns, rows = []]) => (
        <Card key={title} title={`${title} (${rows.length})`} bodyClassName="">
          <DataTable columns={columns} rows={rows.map((r, i) => ({ ...r, key: i }))} rowKey={(r) => r.key} pageSize={10} />
        </Card>
      ))}
    </>
  );
}
