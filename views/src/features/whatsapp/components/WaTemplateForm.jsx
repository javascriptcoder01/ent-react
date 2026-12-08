import Button from "@/components/common/Button";
import Input, { Textarea } from "@/components/common/Input";
import { BODY_LIMIT } from "@/utils/whatsapp";
import { WA_BUTTON_KINDS, WA_CATEGORIES, WA_HEADER_FORMATS, WA_STATUSES, WA_TYPES } from "../whatsapp.constants";
import WaPanel from "./WaPanel";
import WaPreview from "./WaPreview";
import { WaSelect } from "./WaUi";

export default function WaTemplateForm({ form, setForm, onSubmit, onClose, saving }) {
    const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
    const setButtons = (update) => setForm((f) => ({ ...f, buttons: update(f.buttons) }));
    const setBtn = (i, patch) => setButtons((list) => list.map((b, j) => (j === i ? { ...b, ...patch } : b)));

    const submit = (event) => {
        event.preventDefault();
        onSubmit(form);
    };

    return (
        <WaPanel title={`Edit Template: ${form.wid}`} onClose={onClose}>
            <form onSubmit={submit} noValidate className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                        <Input label="Name" value={form.name} onChange={set("name")} />
                        <Input label="Language" value={form.language} onChange={set("language")} />
                        <WaSelect label="Category" options={WA_CATEGORIES} value={form.category} onChange={set("category")} />
                        <WaSelect label="Status" options={WA_STATUSES} value={form.status} onChange={set("status")} />
                        <WaSelect label="Type" options={WA_TYPES} value={form.type} onChange={set("type")} />
                        {form.type === "media" && (
                            <>
                                <WaSelect label="Header Format" placeholder="Select" options={WA_HEADER_FORMATS} value={form.headerFormat} onChange={set("headerFormat")} />
                                <Input label="Default Media URL (https)" value={form.headerUrl} onChange={set("headerUrl")} />
                            </>
                        )}
                    </div>
                    <Textarea label={`Body (${form.body.length}/${BODY_LIMIT})`} rows={8} value={form.body} onChange={set("body")} />
                    <Input label="Footer" maxLength={60} value={form.footer} onChange={set("footer")} />

                    <div className="space-y-2">
                        <span className="label">Buttons</span>
                        {form.buttons.map((b, i) => (
                            <div key={i} className="grid items-end gap-2 md:grid-cols-[130px_1fr_1fr_auto]">
                                <WaSelect options={WA_BUTTON_KINDS} value={b.kind} onChange={(e) => setBtn(i, { kind: e.target.value })} />
                                <Input placeholder="Text" value={b.text} onChange={(e) => setBtn(i, { text: e.target.value })} />
                                {b.kind !== "quick_reply" ? (
                                    <Input placeholder="Phone / URL" value={b.value ?? ""} onChange={(e) => setBtn(i, { value: e.target.value })} />
                                ) : (
                                    <span />
                                )}
                                <button type="button" aria-label="Remove button" className="btn btn-icon" onClick={() => setButtons((list) => list.filter((_, j) => j !== i))}>
                                    <i className="bx bx-trash text-danger" />
                                </button>
                            </div>
                        ))}
                        <button type="button" className="text-sm text-primary" onClick={() => setButtons((list) => [...list, { kind: "url", text: "", value: "" }])}>
                            + Add button
                        </button>
                    </div>

                    <div className="flex gap-2">
                        <Button type="submit" icon="bx-save" loading={saving}>Update Template</Button>
                        <Button variant="outline" onClick={onClose}>Cancel</Button>
                    </div>
                </div>
                <WaPreview t={form} />
            </form>
        </WaPanel>
    );
}
