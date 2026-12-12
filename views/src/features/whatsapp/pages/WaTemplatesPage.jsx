import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Input from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import Modal from "@/components/common/Modal";
import StatTile from "@/components/common/StatTile";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { titleCase } from "@/utils/formatters";
import { TEMPLATE_STATUS_TONE } from "@/utils/whatsapp";
import WaTemplateDetails from "../components/WaTemplateDetails";
import WaTemplateForm from "../components/WaTemplateForm";
import { WaBadge, WaSelect } from "../components/WaUi";
import { WA_CATEGORIES, WA_EMPTY_FILTERS, WA_SAVE_STATUS, WA_STATUSES, WA_TYPES } from "../whatsapp.constants";
import {
    selectWaSaveStatus, selectWaTemplateBusy, selectWaTemplateStats, selectWaTemplates, selectWaTemplatesError, selectWaTemplatesLoading,
} from "../whatsappSelectors";
import { whatsappActions as a } from "../whatsappSlice";

const STATUS_ORDER = WA_STATUSES.map((s) => s.value);
// Approved first, then by template ID
const byStatusThenId = (x, y) => STATUS_ORDER.indexOf(x.status) - STATUS_ORDER.indexOf(y.status) || Number(x.wid) - Number(y.wid);

const toForm = (t) => ({ ...t, headerFormat: t.headerFormat ?? "", headerUrl: t.headerUrl ?? "", footer: t.footer ?? "", buttons: t.buttons ?? [] });

function ActionButton({ label, icon, onClick }) {
    return (
        <button type="button" className="btn btn-icon" aria-label={label} title={label} onClick={onClick}>
            <i className={`bx ${icon}`} />
        </button>
    );
}

export default function WaTemplatesPage() {
    const dispatch = useDispatch();
    const templates = useSelector(selectWaTemplates);
    const stats = useSelector(selectWaTemplateStats);
    const loading = useSelector(selectWaTemplatesLoading);
    const error = useSelector(selectWaTemplatesError);
    const busy = useSelector(selectWaTemplateBusy);
    const saveStatus = useSelector(selectWaSaveStatus);

    const [filters, setFilters] = useState(WA_EMPTY_FILTERS);
    const [layout, setLayout] = useViewMode("waTemplates.view");
    const [view, setView] = useState(null);
    const [form, setForm] = useState(null);
    const [removing, setRemoving] = useState(null);

    useEffect(() => {
        dispatch(a.fetchTemplatesRequest(filters));
    }, [filters, dispatch]);

    // Close the edit panel once the saga reports a successful save
    useEffect(() => {
        if (saveStatus !== WA_SAVE_STATUS.SAVED) return;
        setForm(null);
        dispatch(a.resetSaveStatus());
    }, [saveStatus, dispatch]);

    const filter = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

    // Only one panel is open at a time
    const openView = (t) => {
        setForm(null);
        setView(t);
    };
    const openEdit = (t) => {
        setView(null);
        setForm(toForm(t));
    };

    const confirmRemove = () => {
        if (view?.wid === removing.wid) setView(null);
        if (form?.wid === removing.wid) setForm(null);
        dispatch(a.removeTemplateRequest(removing.wid));
        setRemoving(null);
    };

    const sorted = [...templates].sort(byStatusThenId);
    const typeText = (t) => (t.type === "media" ? `Media · ${titleCase(t.headerFormat, "")}` : "Text");

    const cards = (
        <div className="p-5">
            {error ? (
                <ErrorMessage message={error} />
            ) : loading ? (
                <Loader />
            ) : !sorted.length ? (
                <EmptyState message="No templates yet. Click Sync Templates." />
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {sorted.map((t) => (
                        <article key={t.wid} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition hover:border-primary/40">
                            <div className="flex items-start justify-between gap-3 border-b border-border bg-primary-soft/40 px-4 py-3">
                                <div className="flex min-w-0 items-start gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface text-lg text-primary" aria-hidden="true">
                                        <i className={`bx ${t.type === "media" ? "bx-image" : "bx-message-square-detail"}`} />
                                    </span>
                                    <div className="min-w-0">
                                        <h6 className="break-words text-base">{t.name}</h6>
                                        <p className="text-xs">Template ID {t.wid}</p>
                                    </div>
                                </div>
                                <WaBadge className={TEMPLATE_STATUS_TONE[t.status]}>{t.status}</WaBadge>
                            </div>
                            <div className="flex flex-1 flex-col gap-3 px-4 py-3 text-sm">
                                <div className="flex flex-wrap items-center gap-2">
                                    <WaBadge className="bg-cyan-100 text-cyan-700">{t.category}</WaBadge>
                                    <span className="inline-flex items-center gap-1 text-xs"><i className="bx bx-layer text-primary" aria-hidden="true" /> {typeText(t)}</span>
                                    <span className="inline-flex items-center gap-1 text-xs"><i className="bx bx-globe text-primary" aria-hidden="true" /> {t.language}</span>
                                </div>
                                <p className="line-clamp-3 rounded-md bg-body/70 px-3 py-2 text-xs break-words whitespace-pre-line text-heading">{t.body || "No message text"}</p>
                            </div>
                            <div className="grid grid-cols-3 gap-2 border-t border-border bg-body/50 px-4 py-3">
                                <button type="button" className="btn btn-label btn-sm" onClick={() => openView(t)} aria-label={`View ${t.name}`}>
                                    <i className="bx bx-show" aria-hidden="true" /> View
                                </button>
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(t)} aria-label={`Edit ${t.name}`}>
                                    <i className="bx bx-pencil" aria-hidden="true" /> Edit
                                </button>
                                <button type="button" className="btn btn-outline btn-sm text-danger" onClick={() => setRemoving(t)} aria-label={`Delete ${t.name}`}>
                                    <i className="bx bx-trash" aria-hidden="true" /> Delete
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </div>
    );

    const columns = [
        { key: "wid", header: "Template ID" },
        { key: "name", header: "Name", render: (t) => <span className="font-medium text-heading">{t.name}</span> },
        { key: "category", header: "Category", render: (t) => <WaBadge className="bg-cyan-100 text-cyan-700">{t.category}</WaBadge> },
        { key: "type", header: "Type", render: (t) => (t.type === "media" ? `Media · ${titleCase(t.headerFormat, "")}` : "Text") },
        { key: "language", header: "Language" },
        { key: "status", header: "Status", render: (t) => <WaBadge className={TEMPLATE_STATUS_TONE[t.status]}>{t.status}</WaBadge> },
        {
            key: "actions",
            header: "Actions",
            render: (t) => (
                <div className="flex gap-1">
                    <ActionButton label="View" icon="bx-show" onClick={() => openView(t)} />
                    <ActionButton label="Edit" icon="bx-pencil" onClick={() => openEdit(t)} />
                    <ActionButton label="Delete" icon="bx-trash" onClick={() => setRemoving(t)} />
                </div>
            ),
        },
    ];

    return (
        <>
            <Card
                title="WhatsApp Templates"
                bodyClassName=""
                actions={
                    <>
                        <Button variant="outline" icon="bx-refresh" disabled={loading} onClick={() => dispatch(a.fetchTemplatesRequest(filters))}>Refresh</Button>
                        <Button icon="bx-cloud-download" loading={busy} onClick={() => dispatch(a.syncTemplatesRequest())}>Sync Templates</Button>
                    </>
                }
            >
                <div className="flex flex-wrap gap-3 px-5 pt-4">
                    <StatTile value={stats.total} label="Total Templates" />
                    <StatTile value={stats.approved} label="Approved" />
                </div>

                <div className="grid gap-2 border-b border-border px-5 py-4 sm:grid-cols-2 lg:flex">
                    <Input type="search" placeholder="Search by name or ID" value={filters.q} onChange={filter("q")} className="lg:w-56" />
                    <WaSelect placeholder="All Types" options={WA_TYPES} value={filters.type} onChange={filter("type")} className="lg:w-36" />
                    <WaSelect placeholder="All Categories" options={WA_CATEGORIES} value={filters.category} onChange={filter("category")} className="lg:w-44" />
                    <WaSelect placeholder="All Statuses" options={WA_STATUSES} value={filters.status} onChange={filter("status")} className="lg:w-40" />
                    <ViewToggle view={layout} onChange={setLayout} label="Templates view" className="self-end" />
                </div>

                {view && <WaTemplateDetails template={view} onClose={() => setView(null)} />}
                {form && (
                    <WaTemplateForm
                        form={form}
                        setForm={setForm}
                        saving={busy}
                        onSubmit={(body) => dispatch(a.saveTemplateRequest({ wid: body.wid, body }))}
                        onClose={() => setForm(null)}
                    />
                )}

                {layout === "grid" ? cards : <DataTable columns={columns} rows={sorted} loading={loading} error={error} emptyText="No templates yet. Click Sync Templates." />}
            </Card>

            <Modal
                open={Boolean(removing)}
                title="Remove template?"
                onClose={() => setRemoving(null)}
                footer={
                    <>
                        <Button variant="outline" onClick={() => setRemoving(null)}>Cancel</Button>
                        <Button variant="danger" disabled={busy} onClick={confirmRemove}>Remove</Button>
                    </>
                }
            >
                <p>&quot;{removing?.name}&quot; will be removed from the CRM only. It stays in Authkey.</p>
            </Modal>
        </>
    );
}
