import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import InlineSelect from "@/components/common/InlineSelect";
import Loader from "@/components/common/Loader";
import Modal from "@/components/common/Modal";
import Pagination from "@/components/common/Pagination";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { useDebounce } from "@/hooks/useDebounce";
import { useLocations } from "@/hooks/useLocations";
import { CLIENT_PRIORITIES, CLIENT_STATUSES, PRIORITY_TONES, STATUS_TONES } from "@/utils/constants";
import { formatDate, titleCase } from "@/utils/formatters";
import ClientFilters, { EMPTY_CLIENT_FILTERS } from "../components/ClientFilters";
import ClientImportModal from "../components/ClientImportModal";

function CardRow({ icon, label, children }) {
  return (
    <div className="flex items-start gap-2.5">
      <i className={`bx ${icon} mt-0.5 text-base text-primary`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <span className="text-[11px] font-medium tracking-wide uppercase">{label}</span>
        <p className="break-words text-heading">{children || "N/A"}</p>
      </div>
    </div>
  );
}

export default function ClientListPage() {
  const navigate = useNavigate();
  const { stateName } = useLocations();
  const [filters, setFilters] = useState(EMPTY_CLIENT_FILTERS);
  const [page, setPage] = useState(1);
  const [view, setView] = useViewMode("clients.view");
  const [deleting, setDeleting] = useState(null); // client waiting for delete confirmation
  const [importing, setImporting] = useState(false); // import dialog open
  const [run, busy] = useAction();
  const query = useDebounce(JSON.stringify(filters));
  const { data, loading, error, reload } = useAsync(() => clientApi.list({ ...JSON.parse(query), page, limit: 50 }), [query, page]);

  const clients = data?.clients ?? [];
  const isAdmin = Boolean(data?.isAdmin); // decided by the server; delete is hidden for everyone else

  const apply = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const confirmDelete = async () => {
    const deleted = await run(() => clientApi.remove(deleting.id), { success: (r) => r.message });
    setDeleting(null);
    if (!deleted) return;
    if (clients.length === 1 && page > 1) setPage((p) => p - 1); // last row of a later page
    else reload();
  };

  const deleteIcon = (c) =>
    isAdmin && (
      <Button
        variant="icon"
        icon="bx-trash"
        className="text-[#ff3e1d]"
        title="Delete client"
        aria-label={`Delete ${c.clientName}`}
        onClick={() => setDeleting(c)}
      />
    );

  const columns = [
    { key: "id", header: "Client ID" },
    { key: "track", header: "Track", render: (c) => <IconLink solid to={`/marketing/track-client?id=${c.id}`} icon="bx-map" label="Track client" /> },
    { key: "registrationDate", header: "Reg. Date", render: (c) => formatDate(c.registrationDate) },
    { key: "clientName", header: "Client Name" },
    { key: "clientType", header: "Type", render: (c) => titleCase(c.clientType) },
    { key: "state", header: "State", render: (c) => stateName(c.state) },
    { key: "city", header: "City", render: (c) => c.city || "N/A" },
    { key: "contact", header: "Contact", render: (c) => <>{c.phoneNumber}<div className="text-xs">{c.email}</div></> },
    { key: "clientStatus", header: "Status", render: (c) => <InlineSelect label="Status" value={c.clientStatus} options={CLIENT_STATUSES} success={(r) => r.message} onSave={(v) => clientApi.setStatus(c.id, v)} /> },
    { key: "priority", header: "Priority", render: (c) => <InlineSelect label="Priority" value={c.priority} options={CLIENT_PRIORITIES} success={(r) => r.message} onSave={(v) => clientApi.setPriority(c.id, v)} /> },
    { key: "clientCategory", header: "Category", render: (c) => titleCase(c.clientCategory) },
    { key: "createdBy", header: "Created By" },
    {
      key: "actions",
      header: "Actions",
      render: (c) => (
        <div className="flex items-center gap-1">
          <IconLink to={`/marketing/add-client?id=${c.id}`} icon="bx-edit" label="Edit client" />
          {deleteIcon(c)}
        </div>
      ),
    },
  ];

  const statusSelect = (c) => <InlineSelect label="Status" value={c.clientStatus} options={CLIENT_STATUSES} success={(r) => r.message} onSave={(v) => clientApi.setStatus(c.id, v)} />;
  const prioritySelect = (c) => <InlineSelect label="Priority" value={c.priority} options={CLIENT_PRIORITIES} success={(r) => r.message} onSave={(v) => clientApi.setPriority(c.id, v)} />;

  const cards = (
    <div className="p-5">
      {error ? (
        <ErrorMessage message={error} />
      ) : loading ? (
        <Loader />
      ) : !clients.length ? (
        <EmptyState message="No clients found" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {clients.map((c) => (
            <article key={c.id} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition hover:border-primary/40">
              <div className="flex items-start justify-between gap-3 border-b border-border bg-primary-soft/40 px-4 py-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface text-lg text-primary" aria-hidden="true">
                    <i className={`bx ${c.clientType === "individual" ? "bx-user" : "bx-buildings"}`} />
                  </span>
                  <div className="min-w-0">
                    <h6 className="break-words text-base">{c.clientName}</h6>
                    <p className="text-xs">
                      Client ID {c.id} · {formatDate(c.registrationDate)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {c.clientStatus && <Badge tone={STATUS_TONES[c.clientStatus]}>{c.clientStatus}</Badge>}
                  {c.priority && <Badge tone={PRIORITY_TONES[c.priority]}>{c.priority}</Badge>}
                </div>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 px-4 py-3 text-sm">
                <CardRow icon="bx-id-card" label="Type">{titleCase(c.clientType)}</CardRow>
                <CardRow icon="bx-category" label="Category">{titleCase(c.clientCategory)}</CardRow>
                <CardRow icon="bx-map-pin" label="State & City">{[stateName(c.state), c.city].filter(Boolean).join(", ")}</CardRow>
                <CardRow icon="bx-phone" label="Mobile">{c.phoneNumber}</CardRow>
                <div className="col-span-2">
                  <CardRow icon="bx-envelope" label="E-mail">{c.email}</CardRow>
                </div>
                <CardRow icon="bx-user" label="Created By">{c.createdBy}</CardRow>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-border bg-body/50 px-4 py-3">
                <div className="min-w-0 [&_select]:w-full [&_select]:min-w-0">{statusSelect(c)}</div>
                <div className="min-w-0 [&_select]:w-full [&_select]:min-w-0">{prioritySelect(c)}</div>
                <Link to={`/marketing/track-client?id=${c.id}`} className="btn btn-label btn-sm" aria-label={`Track ${c.clientName}`}>
                  <i className="bx bx-map" aria-hidden="true" /> Track
                </Link>
                <Link to={`/marketing/add-client?id=${c.id}`} className="btn btn-outline btn-sm" aria-label={`Edit ${c.clientName}`}>
                  <i className="bx bx-edit" aria-hidden="true" /> Edit
                </Link>
                {isAdmin && (
                  <Button variant="outline" size="sm" icon="bx-trash" className="col-span-2 text-[#ff3e1d]" aria-label={`Delete ${c.clientName}`} onClick={() => setDeleting(c)}>
                    Delete
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      <Card
        title="All Clients"
        bodyClassName=""
        actions={
          <>
            <a className="btn btn-success" href={clientApi.exportUrl(filters)}><i className="bx bx-export" />Export</a>
            <Button variant="outline" icon="bx-import" onClick={() => setImporting(true)}>Import</Button>
            <Button icon="bx-plus" onClick={() => navigate("/marketing/add-client")}>Client</Button>
          </>
        }
      >
        <ClientFilters filters={filters} onChange={apply}>
          <ViewToggle view={view} onChange={setView} label="Clients view" className="self-end justify-self-start" />
        </ClientFilters>
        {view === "grid" ? cards : <DataTable columns={columns} rows={clients} loading={loading} error={error} emptyText="No clients found" />}
        <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} info={data ? `${data.totalClients} clients` : ""} />
      </Card>

      <Modal
        open={Boolean(deleting)}
        title="Delete Client"
        onClose={() => !busy && setDeleting(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={busy}>Keep client</Button>
            <Button variant="danger" icon="bx-trash" loading={busy} onClick={confirmDelete}>Delete</Button>
          </>
        }
      >
        <p>
          Delete <strong>{deleting?.clientName}</strong> (Client ID {deleting?.id}) permanently?
        </p>
        <p className="mt-2 text-sm">
          Its follow-ups, interactions, services, team assignments and documents will also be deleted. This cannot be undone. A client that has leads cannot be deleted.
        </p>
      </Modal>

      <ClientImportModal
        open={importing}
        onClose={() => setImporting(false)}
        onImported={() => {
          if (page > 1) setPage(1);
          else reload();
        }}
      />
    </>
  );
}