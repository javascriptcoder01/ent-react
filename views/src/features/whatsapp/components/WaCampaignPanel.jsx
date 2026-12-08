import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import Button from "@/components/common/Button";
import Input, { Textarea } from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import { toast } from "@/utils/toast";
import { countVariables, MAX_RECIPIENTS, parseNumbers, readNumbersFile } from "@/utils/whatsapp";
import { WA_TYPES } from "../whatsapp.constants";
import { selectWaCreatedCampaignId, selectWaSending, selectWaTemplates } from "../whatsappSelectors";
import { whatsappActions as a } from "../whatsappSlice";
import WaPanel from "./WaPanel";
import WaPreview from "./WaPreview";
import { WaSelect } from "./WaUi";

export default function WaCampaignPanel({ selected, onClose }) {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const allTemplates = useSelector(selectWaTemplates);
    const sending = useSelector(selectWaSending);
    const createdId = useSelector(selectWaCreatedCampaignId);

    const [type, setType] = useState("");
    const [wid, setWid] = useState("");
    const [headerUrl, setHeaderUrl] = useState("");
    const [vars, setVars] = useState([]);
    const [source, setSource] = useState("clients"); // clients | numbers
    const [text, setText] = useState("");
    const [confirming, setConfirming] = useState(false);

    useEffect(() => {
        dispatch(a.fetchTemplatesRequest({ status: "Approved" }));
    }, [dispatch]);

    // Campaign created -> open its progress (queued messages are sent from that page)
    useEffect(() => {
        if (!createdId) return;
        dispatch(a.clearCreatedCampaign());
        navigate(`/marketing/whatsapp/campaigns?wa=${createdId}`);
    }, [createdId, dispatch, navigate]);

    const templates = allTemplates.filter((t) => t.status === "Approved" && (!type || t.type === type));
    const template = templates.find((t) => t.wid === wid);
    const numbers = useMemo(() => parseNumbers(text), [text]);
    const count = source === "clients" ? selected.size : numbers.valid.length;

    const pickTemplate = (value) => {
        const t = allTemplates.find((x) => x.wid === value);
        setWid(value);
        setHeaderUrl(t?.headerUrl ?? "");
        setVars(Array(countVariables(t?.body)).fill(""));
    };

    const pickType = (e) => {
        setType(e.target.value);
        pickTemplate("");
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

    const submit = (event) => {
        event.preventDefault();
        if (!template) return toast.error("Select an approved template");
        if (!count) return toast.error("Select or upload recipients");
        if (count > MAX_RECIPIENTS) return toast.error(`Max ${MAX_RECIPIENTS} recipients per campaign`);
        if (template.type === "media" && !headerUrl.startsWith("https://")) return toast.error("Media URL (https) is required");
        if (vars.some((v) => !v.trim())) return toast.error("Fill all variables");
        setConfirming(true);
    };

    const send = () => {
        setConfirming(false);
        dispatch(
            a.sendCampaignRequest({
                wid,
                headerUrl,
                variables: vars,
                ...(source === "clients" ? { clientIds: [...selected.keys()] } : { mobiles: numbers.valid }),
            }),
        );
    };

    const sourceButton = (value, label, icon) => (
        <Button variant={source === value ? "primary" : "outline"} icon={icon} aria-pressed={source === value} onClick={() => setSource(value)}>
            {label}
        </Button>
    );

    return (
        <WaPanel title="WhatsApp Campaign" icon="bx-message-rounded" onClose={onClose}>
            <p className="mb-4 flex items-start gap-2 rounded-md bg-info/15 px-4 py-3 text-xs text-info">
                <i className="bx bx-info-circle text-base" />
                <span>Sends a <strong>real WhatsApp message</strong> through Authkey (+91). Only approved templates from the Templates page are listed.</span>
            </p>

            <form onSubmit={submit} noValidate className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-4">
                    <WaSelect label="Template Type" placeholder="All types" options={WA_TYPES} value={type} onChange={pickType} />
                    <WaSelect
                        label="Approved Template"
                        placeholder="Select template"
                        value={wid}
                        onChange={(e) => pickTemplate(e.target.value)}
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

                    <div>
                        <span className="label">Send To</span>
                        <div className="flex flex-wrap gap-2">
                            {sourceButton("clients", `Selected Clients (${selected.size})`)}
                            {sourceButton("numbers", "Upload Numbers", "bx-upload")}
                        </div>
                    </div>

                    {source === "numbers" && (
                        <>
                            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border py-3 text-sm">
                                <i className="bx bx-upload text-primary" /> Choose .xlsx / .xls / .csv / .txt
                                <input type="file" accept=".xlsx,.xls,.csv,.txt" className="hidden" onChange={upload} />
                            </label>
                            <Textarea label="Or paste numbers" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
                        </>
                    )}

                    <p className="rounded-md bg-body px-4 py-2 text-sm">
                        <strong className="text-heading">{count}</strong> recipient(s) selected
                        {source === "numbers" && ` · ${numbers.invalid} invalid · ${numbers.duplicates} duplicate`}
                    </p>
                </div>

                <div>
                    <span className="label">Preview</span>
                    <WaPreview t={template} vars={vars} />
                </div>

                <div className="flex justify-end gap-3 lg:col-span-2">
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button type="submit" icon="bx-send" loading={sending}>Send WhatsApp</Button>
                </div>
            </form>

            <Modal
                open={confirming}
                title="Send WhatsApp campaign?"
                onClose={() => setConfirming(false)}
                footer={
                    <>
                        <Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
                        <Button onClick={send}>Send now</Button>
                    </>
                }
            >
                <p>The real template &quot;{template?.name}&quot; will be sent to {count} recipient(s). It cannot be undone.</p>
            </Modal>
        </WaPanel>
    );
}
