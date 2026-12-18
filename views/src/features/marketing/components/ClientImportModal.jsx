import { useState } from "react";
import { clientApi } from "@/api/services/marketing.api";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import { useAction } from "@/hooks/useAction";

function Stat({ label, value, tone = "" }) {
    return (
        <div className="rounded-md border border-border bg-surface px-3 py-2">
            <p className="text-[11px] font-medium tracking-wide uppercase">{label}</p>
            <p className={`text-lg font-semibold ${tone}`}>{value}</p>
        </div>
    );
}

// Upload a client file in the same format as Export.
// "Check file" validates only (nothing is saved); "Import" saves the clients.
export default function ClientImportModal({ open, onClose, onImported }) {
    const [file, setFile] = useState(null);
    const [result, setResult] = useState(null); // last server answer
    const [run, busy] = useAction();

    const imported = Boolean(result && !result.dryRun);

    const close = () => {
        if (busy) return;
        setFile(null);
        setResult(null);
        onClose();
    };

    const pick = (e) => {
        setFile(e.target.files?.[0] ?? null);
        setResult(null);
    };

    const submit = async (dryRun) => {
        if (!file) return;
        const formData = new FormData();
        formData.append("sheet", file);
        formData.append("dryRun", dryRun ? "1" : "0");
        const res = await run(() => clientApi.importSheet(formData), { success: (r) => r.message });
        if (!res) return;
        setResult(res);
        if (!dryRun) onImported?.(res);
    };

    return (
        <Modal
            open={open}
            title="Import Clients"
            onClose={close}
            footer={
                <>
                    <Button variant="outline" onClick={close} disabled={busy}>{imported ? "Close" : "Cancel"}</Button>
                    <Button variant="outline" icon="bx-check-shield" disabled={!file || busy || imported} onClick={() => submit(true)}>
                        Check file
                    </Button>
                    <Button icon="bx-import" loading={busy} disabled={!file || imported || (result && !result.ready)} onClick={() => submit(false)}>
                        Import
                    </Button>
                </>
            }
        >
            <p className="text-sm">
                Upload the Excel file exactly as exported (up to 5,000 rows). A client with the same name and phone number that already exists is skipped.
            </p>

            <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={pick}
                disabled={busy}
                aria-label="Client file"
                className="mt-3 block w-full text-sm"
            />

            {result && (
                <div className="mt-4">
                    <p className="mb-2 text-sm font-medium text-heading">{result.message}</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <Stat label="Rows in file" value={result.total} />
                        <Stat label={result.dryRun ? "Ready to import" : "Imported"} value={result.ready} tone="text-green-600" />
                        <Stat label="Already exist" value={result.duplicates} />
                        <Stat label="Errors" value={result.errors} tone={result.errors ? "text-red-600" : ""} />
                    </div>

                    {result.errorRows?.length > 0 && (
                        <div className="mt-3 max-h-52 overflow-auto rounded-md border border-border bg-surface text-xs">
                            <table className="w-full">
                                <thead>
                                    <tr className="text-left">
                                        <th className="px-2 py-1">Row</th>
                                        <th className="px-2 py-1">Client</th>
                                        <th className="px-2 py-1">Phone</th>
                                        <th className="px-2 py-1">Problem</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {result.errorRows.map((r, i) => (
                                        <tr key={i} className="border-t border-border">
                                            <td className="px-2 py-1">{r.row ?? "—"}</td>
                                            <td className="px-2 py-1">{r.name || "—"}</td>
                                            <td className="px-2 py-1">{r.phone || "—"}</td>
                                            <td className="px-2 py-1 text-red-600">{r.reason}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </Modal>
    );
}