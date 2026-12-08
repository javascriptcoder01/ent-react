// SAMPLE DATA, shown only when Mailchimp cannot return a campaign report. Always labelled "Sample" in the UI.
// Set to false to show "Report unavailable" instead.
export const USE_SAMPLE_REPORT = true;

const TOTAL = 77;
const OPENED = 35;
const BOUNCED = 3;

// Same shape as /get-campaign-report/:id. Recipients are made up (example.com addresses).
export function sampleReport(run) {
  const start = new Date(run.createdAt).getTime() || 0;
  const emails = Array.from({ length: TOTAL }, (_, i) => `sample${i + 1}@example.com`);
  const at = (i) => new Date(start + (i + 1) * 1000).toISOString();
  const delivered = TOTAL - OPENED - BOUNCED;

  return {
    summary: { emails_sent: TOTAL, opens: { unique_opens: OPENED }, bounces: { hard_bounces: BOUNCED }, send_time: run.createdAt },
    recipients: emails,
    opens: emails.slice(delivered, delivered + OPENED).map((email, i) => ({ email, details: [{ timestamp: at(delivered + i) }] })),
    bounces: emails.slice(TOTAL - BOUNCED).map((email, i) => ({ email, detail: "Sample bounce", time: at(TOTAL - BOUNCED + i) })),
  };
}
