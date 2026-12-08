// SAMPLE campaign to preview the colored progress line. It exists only in the browser:
// nothing is saved or sent, and real campaigns are never changed. Shown in local development only.
export const SHOW_SAMPLE_CAMPAIGN = import.meta.env.DEV;

export const SAMPLE_ID = -1;

const COUNTS = { sent: 5, delivered: 32, read: 35, failed: 3, skipped: 2 };
const STARTED = "2025-04-28T11:10:40Z";

export const SAMPLE_RECIPIENTS = Object.entries(COUNTS)
    .flatMap(([status, n]) => Array(n).fill(status))
    .map((status, i) => ({
        id: i + 1,
        clientName: `Sample Recipient ${i + 1}`,
        mobile: `XXXXXX${String(i + 1).padStart(4, "0")}`, // not a dialable number
        status,
        sentAt: status === "skipped" ? null : new Date(Date.parse(STARTED) + i * 1000).toISOString(),
        error: status === "failed" ? "Sample failure" : status === "skipped" ? "Sample skip" : null,
    }));

export const SAMPLE_CAMPAIGN = {
    id: SAMPLE_ID,
    wid: "000000",
    templateName: "SAMPLE campaign",
    total: SAMPLE_RECIPIENTS.length,
    status: "completed",
    counts: COUNTS,
    createdBy: "sample",
    createdAt: STARTED,
};
