import { useRef } from "react";
import { apiClient } from "@/api/apiClient";
import { ENDPOINTS } from "@/api/apiEndpoints";
import Button from "@/components/common/Button";
import { useAction } from "@/hooks/useAction";

// Uploads the Authkey WhatsApp report; the server updates this campaign's messages (delivered / read / failed + reason)
export default function WaReportImport({ campaignId, onDone }) {
    const input = useRef(null);
    const [run, busy] = useAction();

    const upload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // the same file can be chosen again later
        if (!file) return;
        const formData = new FormData();
        formData.append("sheet", file);
        const res = await run(
            () => apiClient.post(ENDPOINTS.marketing.waImportReport(campaignId), formData, { timeout: 0 }),
            { success: (r) => r.message },
        );
        if (res) onDone?.(res);
    };

    return (
        <>
            <input ref={input} type="file" accept=".xlsx,.xls,.csv" hidden onChange={upload} aria-label="Authkey report file" />
            <Button variant="outline" icon="bx-upload" loading={busy} onClick={() => input.current?.click()}>
                Import Authkey report
            </Button>
        </>
    );
}