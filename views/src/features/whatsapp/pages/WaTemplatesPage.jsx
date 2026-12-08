import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Input from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import StatTile from "@/components/common/StatTile";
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

                <DataTable columns={columns} rows={[...templates].sort(byStatusThenId)} loading={loading} error={error} emptyText="No templates yet. Click Sync Templates." />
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
