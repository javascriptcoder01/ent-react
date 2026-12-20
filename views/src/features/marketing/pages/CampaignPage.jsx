import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { campaignApi, clientApi } from "@/api/services/marketing.api";
import { whatsappApi } from "@/api/services/whatsapp.api";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Pagination from "@/components/common/Pagination";
import WaCampaignPanel from "@/features/whatsapp/components/WaCampaignPanel";
import { useAsync } from "@/hooks/useAsync";
import { useDebounce } from "@/hooks/useDebounce";
import { useLocations } from "@/hooks/useLocations";
import { useWaBalance } from "@/hooks/useWaBalance";
import { PRIORITY_TONES, STATUS_TONES } from "@/utils/constants";
import { downloadCsv, titleCase } from "@/utils/formatters";
import CampaignFilters from "../components/CampaignFilters";
import { EMPTY_CLIENT_FILTERS } from "../components/ClientFilters";
import EmailCampaignPanel from "../components/EmailCampaignPanel";

// Email and WhatsApp campaign counts; a failing list does not hide the other
const countCampaigns = async () => {
  const [email, whatsapp] = await Promise.all([
    campaignApi.list().catch(() => []),
    whatsappApi.campaigns().then((d) => d.campaigns ?? []).catch(() => []),
  ]);
  return { email: email.length, whatsapp: whatsapp.length };
};

// Summary card: icon, label and count, tinted by tone
function SummaryCard({ icon, label, value, hint, tone, live }) {
  return (
    <div className={`relative flex min-w-0 items-center gap-4 overflow-hidden rounded-xl border border-current/15 px-5 py-4 shadow-sm ${tone}`}>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-br from-white/50 to-transparent" />
      <span className="relative grid size-12 shrink-0 place-items-center rounded-xl bg-white/80 text-2xl text-current shadow-sm" aria-hidden="true">
        <i className={`bx ${icon}`} />
      </span>
      {live && (
        <span className="absolute top-3 right-3 flex items-center gap-1 text-[10px] font-semibold tracking-wide uppercase" title="Updates automatically">
          <span className="size-1.5 animate-pulse rounded-full bg-current" />
          Live
        </span>
      )}
      <div className="relative min-w-0">
        <p className="truncate text-xs font-semibold tracking-wide uppercase">{label}</p>
        <p className="text-3xl leading-tight font-bold tabular-nums">{value}</p>
        {hint && <p className="truncate text-[11px] opacity-70">{hint}</p>}
      </div>
    </div>
  );
}

// The balance card turns red below this amount (INR)
const LOW_BALANCE = 200;
const formatInr = (n) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const badge = (value, tones) => (value ? <Badge tone={tones[value]}>{titleCase(value)}</Badge> : "N/A");

export default function CampaignPage() {
  const { stateName } = useLocations();
  const [params, setParams] = useSearchParams();
  const panel = params.get("new"); // email | whatsapp
  const [filters, setFilters] = useState(EMPTY_CLIENT_FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() => new Map());
  const query = useDebounce(JSON.stringify(filters));
  const { data, loading, error } = useAsync(() => clientApi.list({ ...JSON.parse(query), page, limit: 100 }), [query, page]);
  const wallet = useWaBalance();
  const { data: counts } = useAsync(countCampaigns, [], { email: 0, whatsapp: 0 });

  const clients = data?.clients ?? [];
  const allOnPage = clients.length > 0 && clients.every((c) => selected.has(c.id));

  const openPanel = (name) => setParams({ new: name }, { replace: true });
  const closePanel = () => setParams({}, { replace: true });

  const apply = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const toggle = (list, on) =>
    setSelected((current) => {
      const next = new Map(current);
      list.forEach((c) => (on ? next.set(c.id, c) : next.delete(c.id)));
      return next;
    });

  const exportSelected = () =>
    downloadCsv(
      "selected-clients.csv",
      ["ID", "Name", "Type", "Phone", "Email", "State", "City", "Status", "Priority"],
      [...selected.values()].map((c) => [c.id, c.clientName, c.clientType, c.phoneNumber, c.email, stateName(c.state, ""), c.city, c.clientStatus, c.priority]),
    );

  const columns = [
    {
      key: "select",
      header: "Select",
      render: (c) => <input type="checkbox" aria-label={`Select ${c.clientName}`} checked={selected.has(c.id)} onChange={(e) => toggle([c], e.target.checked)} />,
    },
    { key: "id", header: "Client ID" },
    { key: "clientName", header: "Client Name", render: (c) => <span className="font-medium text-heading">{c.clientName}</span> },
    { key: "clientType", header: "Type", render: (c) => titleCase(c.clientType) },
    { key: "email", header: "Email", render: (c) => c.email || "N/A" },
    { key: "phoneNumber", header: "Phone", render: (c) => c.phoneNumber || "N/A" },
    { key: "location", header: "Location", render: (c) => `${stateName(c.state)}, ${c.city || "N/A"}` },
    { key: "clientStatus", header: "Status", render: (c) => badge(c.clientStatus, STATUS_TONES) },
    { key: "priority", header: "Priority", render: (c) => badge(c.priority, PRIORITY_TONES) },
  ];

  return (
    <Card
      title="Bulk Messaging Campaigns"
      bodyClassName=""
      actions={
        <>
          <Button icon="bx-envelope" onClick={() => openPanel("email")}>Create Email Campaign</Button>
          <Button icon="bx-message-rounded" onClick={() => openPanel("whatsapp")}>Create WhatsApp Campaign</Button>
        </>
      }
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-4 px-5 py-4">
        <SummaryCard icon="bx-message-rounded-dots" label="Total WhatsApp Campaigns" value={counts.whatsapp} tone="bg-green-50 text-green-600" />
        <SummaryCard icon="bx-envelope" label="Total Email Campaigns" value={counts.email} tone="bg-indigo-50 text-indigo-600" />
        <SummaryCard
          icon="bx-wallet"
          label="Authkey Total Balance"
          value={wallet.balance === null ? "—" : formatInr(wallet.balance)}
          hint={
            wallet.balance === null
              ? wallet.loading ? "Loading balance..." : "Could not load balance"
              : wallet.error
                ? "Could not refresh, showing last balance"
                : `Approx. ${Math.floor(wallet.balance / wallet.costPerMessage).toLocaleString("en-IN")} messages at ₹${wallet.costPerMessage}`
          }
          tone={wallet.balance !== null && wallet.balance < LOW_BALANCE ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600"}
          live={wallet.balance !== null && !wallet.error}
        />
      </div>

      <CampaignFilters filters={filters} onChange={apply}>
        <Button variant="outline" icon="bx-download" disabled={!selected.size} onClick={exportSelected}>Export Selected</Button>
      </CampaignFilters>

      {panel === "email" && <EmailCampaignPanel selected={selected} onClose={closePanel} />}
      {panel === "whatsapp" && <WaCampaignPanel selected={selected} onClose={closePanel} />}

      <div className="flex flex-wrap items-center gap-3 px-5 py-3">
        <label className="flex items-center gap-2 text-heading">
          <input type="checkbox" checked={allOnPage} disabled={!clients.length} onChange={(e) => toggle(clients, e.target.checked)} />
          Select all on this page
        </label>
        <span className="text-xs">({selected.size} selected in total)</span>
        {selected.size > 0 && (
          <button type="button" className="text-xs text-primary" onClick={() => setSelected(new Map())}>Clear selection</button>
        )}
      </div>

      <DataTable columns={columns} rows={clients} loading={loading} error={error} emptyText="No clients found" />
      <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} info={data ? `${data.totalClients} clients` : ""} />
    </Card>
  );
}