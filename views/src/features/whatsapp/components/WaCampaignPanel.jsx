import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import Button from "@/components/common/Button";
import Input, { Textarea } from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import { toast } from "@/utils/toast";
import { countVariables, MAX_RECIPIENTS, parseNumbers, readNumbersFile } from "@/utils/whatsapp";
import { WA_DELAY_PRESETS, WA_MAX_DELAY_MS, WA_TYPES } from "../whatsapp.constants";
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
    const [delayMs, setDelayMs] = useState("0");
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

    // Template Type picks the list: Text -> approved text templates, Media -> approved media templates
    const approved = allTemplates.filter((t) => t.status === "Approved");
    const templates = approved.filter((t) => !type || t.type === type);
    const typeOptions = WA_TYPES.map((o) => ({ ...o, label: `${o.label} (${approved.filter((t) => t.type === o.value).length})` }));
    const delay = delayMs === "" ? 0 : Number(delayMs);
    const delayValid = Number.isInteger(delay) && delay >= 0 && delay <= WA_MAX_DELAY_MS;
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
        if (!delayValid) return toast.error(`Delay must be a whole number from 0 to ${WA_MAX_DELAY_MS} ms`);
        setConfirming(true);
    };

    const send = () => {
        setConfirming(false);
        dispatch(
            a.sendCampaignRequest({
                wid,
                headerUrl,
                variables: vars,
                delayMs: delay,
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
                    <WaSelect label="Template Type" placeholder="All types" options={typeOptions} value={type} onChange={pickType} />
                    <div>
                        <WaSelect
                            label="Approved Template"
                            placeholder={type ? `Select ${type} template` : "Select template"}
                            value={wid}
                            onChange={(e) => pickTemplate(e.target.value)}
                            options={templates.map((t) => ({ value: t.wid, label: `${t.name} (${t.category})` }))}
                        />
                        {type && !templates.length && (
                            <p className="mt-1 text-xs text-warning">
                                No approved {type} template yet. Open <Link to="/marketing/templates" className="font-medium underline">Templates</Link>, edit the
                                template and set its Type to {type === "media" ? "Media" : "Text"}.
                            </p>
                        )}
                    </div>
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

                    <div>
                        <Input
                            label="Delay (ms)"
                            type="number"
                            min={0}
                            max={WA_MAX_DELAY_MS}
                            step={100}
                            inputMode="numeric"
                            list="wa-delay-presets"
                            value={delayMs}
                            onChange={(e) => setDelayMs(e.target.value)}
                            error={delayValid ? undefined : `Whole number from 0 to ${WA_MAX_DELAY_MS}`}
                        />
                        <datalist id="wa-delay-presets">
                            {WA_DELAY_PRESETS.map((ms) => (
                                <option key={ms} value={ms} />
                            ))}
                        </datalist>
                        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Delay presets">
                            {WA_DELAY_PRESETS.map((ms) => (
                                <button
                                    key={ms}
                                    type="button"
                                    aria-pressed={delay === ms}
                                    onClick={() => setDelayMs(String(ms))}
                                    className={`rounded-md border px-2.5 py-1 text-xs ${delay === ms ? "border-primary bg-primary-soft text-primary" : "border-border hover:bg-body"}`}
                                >
                                    {ms ? `${ms} ms` : "No delay"}
                                </button>
                            ))}
                        </div>
                        <p className="mt-1 text-xs">
                            {delay > 0 && delayValid
                                ? `One message every ${(delay / 1000).toLocaleString("en-IN")} s.`
                                : "0 = no gap: numbers go out in batches of 200."}
                        </p>
                    </div>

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
                {delay > 0 && (
                    <p className="mt-2 text-sm">
                        Delay {delay.toLocaleString("en-IN")} ms between messages: about {Math.max(1, Math.ceil((count * delay) / 60000))} min in total. Keep the Campaign List page open while it runs.
                    </p>
                )}
            </Modal>
        </WaPanel>
    );
}
