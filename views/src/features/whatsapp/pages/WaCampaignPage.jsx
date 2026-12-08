import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Input, { Textarea } from "@/components/common/Input";
import Pagination from "@/components/common/Pagination";
import ClientFilters, { EMPTY_CLIENT_FILTERS } from "@/features/marketing/components/ClientFilters";
import { useAsync } from "@/hooks/useAsync";
import { useDebounce } from "@/hooks/useDebounce";
import { useLocations } from "@/hooks/useLocations";
import { titleCase } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { countVariables, parseNumbers, readNumbersFile } from "@/utils/whatsapp";
import WaPreview from "../components/WaPreview";
import { WaSelect } from "../components/WaUi";
import { selectWaCreatedCampaignId, selectWaSending, selectWaTemplates } from "../whatsappSelectors";
import { whatsappActions as a } from "../whatsappSlice";

export default function WaCampaignPage() {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { stateName } = useLocations();
    const allTemplates = useSelector(selectWaTemplates);
    const sending = useSelector(selectWaSending);
    const createdId = useSelector(selectWaCreatedCampaignId);

    const [filters, setFilters] = useState(EMPTY_CLIENT_FILTERS);
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState(() => new Map());
    const query = useDebounce(JSON.stringify(filters));
    const { data, loading, error } = useAsync(() => clientApi.list({ ...JSON.parse(query), page, limit: 100 }), [query, page]);

    const [source, setSource] = useState("clients"); // clients | numbers
    const [text, setText] = useState("");
    const [wid, setWid] = useState("");
    const [headerUrl, setHeaderUrl] = useState("");
    const [vars, setVars] = useState([]);

    useEffect(() => {
        dispatch(a.fetchTemplatesRequest({ status: "Approved" }));
    }, [dispatch]);

    // Campaign created -> open its progress
    useEffect(() => {
        if (!createdId) return;
        dispatch(a.clearCreatedCampaign());
        setSelected(new Map());
        navigate(`/marketing/whatsapp/campaigns?wa=${createdId}`);
    }, [createdId, dispatch, navigate]);

    const clients = data?.clients ?? [];
    const templates = allTemplates.filter((t) => t.status === "Approved");
    const template = templates.find((t) => t.wid === wid);
    const numbers = useMemo(() => parseNumbers(text), [text]);
    const count = source === "clients" ? selected.size : numbers.valid.length;
    const allOnPage = clients.length > 0 && clients.every((c) => selected.has(c.id));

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

    const pick = (e) => {
        const t = templates.find((x) => x.wid === e.target.value);
        setWid(e.target.value);
        setHeaderUrl(t?.headerUrl ?? "");
        setVars(Array(countVariables(t?.body)).fill(""));
    };

    const upload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        try {
            setText(await readNumbersFile(file));
        } catch {
            toast.error("Could not read file");
        }
    };

    const send = (event) => {
        event.preventDefault();
        if (!count) return toast.error("Select or upload recipients");
        if (!template) return toast.error("Select an approved template");
        if (template.type === "media" && !headerUrl.startsWith("https://")) return toast.error("Media URL (https) is required");
        if (vars.some((v) => !v.trim())) return toast.error("Fill all variables");
        if (!window.confirm(`This sends the REAL template "${template.name}" to ${count} recipient(s). It cannot be undone.\n\nSend now?`)) return;

        dispatch(
            a.sendCampaignRequest({
                wid,
                headerUrl,
                variables: vars,
                ...(source === "clients" ? { clientIds: [...selected.keys()] } : { mobiles: numbers.valid }),
            }),
        );
    };

    const columns = [
        {
            key: "select",
            header: <input type="checkbox" aria-label="Select all on this page" checked={allOnPage} onChange={(e) => toggle(clients, e.target.checked)} />,
            render: (c) => <input type="checkbox" aria-label={`Select ${c.clientName}`} checked={selected.has(c.id)} onChange={(e) => toggle([c], e.target.checked)} />,
        },
        { key: "id", header: "ID" },
        { key: "clientName", header: "Client Name" },
        { key: "clientType", header: "Type", render: (c) => titleCase(c.clientType) },
        { key: "phoneNumber", header: "Phone", render: (c) => c.phoneNumber || "N/A" },
        { key: "email", header: "Email", render: (c) => c.email || "N/A" },
        { key: "state", header: "State", render: (c) => stateName(c.state) },
        { key: "city", header: "City", render: (c) => c.city || "N/A" },
        { key: "clientStatus", header: "Status", render: (c) => titleCase(c.clientStatus) },
    ];

    return (
        <>
            <div className="card card-body flex flex-wrap items-center justify-between gap-3">
                <div>
                    <span className="label">Approved Templates</span>
                    <p className="text-2xl font-semibold text-heading">{templates.length}</p>
                </div>
                <div className="flex gap-2">
                    <Link className="btn btn-outline" to="/marketing/templates">Templates</Link>
                    <Link className="btn btn-outline" to="/marketing/whatsapp/campaigns">View campaigns</Link>
                </div>
            </div>

            <Card title="WhatsApp Campaign">
                <form onSubmit={send} noValidate className="grid gap-5 lg:grid-cols-2">
                    <div className="space-y-4">
                        <WaSelect
                            label="Approved Template"
                            placeholder="Select template"
                            value={wid}
                            onChange={pick}
                            options={templates.map((t) => ({ value: t.wid, label: `${t.name} (${t.category})` }))}
                        />
                        {template?.type === "media" && (
                            <Input label="Header Media URL (https)" value={headerUrl} onChange={(e) => setHeaderUrl(e.target.value)} />
                        )}
                        {vars.map((v, i) => (
                            <Input
                                key={i}
                                label={`{{${i + 1}}} value`}
                                placeholder="Use {name} for client name"
                                value={v}
                                onChange={(e) => setVars((list) => list.map((x, j) => (j === i ? e.target.value : x)))}
                            />
                        ))}

                        <div className="space-y-2">
                            <span className="label">Send To</span>
                            <div className="flex flex-wrap gap-4 text-sm">
                                <label className="flex items-center gap-2">
                                    <input type="radio" name="wa-source" checked={source === "clients"} onChange={() => setSource("clients")} />
                                    Selected Clients ({selected.size})
                                </label>
                                <label className="flex items-center gap-2">
                                    <input type="radio" name="wa-source" checked={source === "numbers"} onChange={() => setSource("numbers")} />
                                    Upload / Paste Numbers
                                </label>
                            </div>
                        </div>

                        {source === "numbers" && (
                            <>
                                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border py-3 text-sm">
                                    <i className="bx bx-upload text-primary" /> Choose .xlsx / .xls / .csv / .txt
                                    <input type="file" accept=".xlsx,.xls,.csv,.txt" className="hidden" onChange={upload} />
                                </label>
                                <Textarea label="Or paste numbers" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
                                <p className="text-xs text-gray-500">
                                    {numbers.valid.length} valid, {numbers.invalid} invalid, {numbers.duplicates} duplicate
                                </p>
                            </>
                        )}

                        <Button type="submit" icon="bx-send" loading={sending}>Send WhatsApp ({count})</Button>
                    </div>
                    <div>
                        <span className="label">Preview</span>
                        <WaPreview t={template} vars={vars} />
                    </div>
                </form>
            </Card>

            {source === "clients" && (
                <Card title={`Clients (${selected.size} selected)`} bodyClassName="">
                    <ClientFilters filters={filters} onChange={apply} />
                    <DataTable columns={columns} rows={clients} loading={loading} error={error} emptyText="No clients found" />
                    <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} />
                </Card>
            )}
        </>
    );
}