// Maps the Mailchimp report from /get-campaign-report/:id to what the Campaign List shows
import { formatDateTime } from "@/utils/formatters";

// [status, badge classes, progress-bar color]
export const EMAIL_STATUSES = [
  ["queued", "bg-gray-100 text-gray-700", "border border-gray-300 bg-gray-100"],
  ["sent", "bg-indigo-100 text-indigo-700", "bg-[#696cff]"],
  ["delivered", "bg-amber-100 text-amber-700", "bg-[#ffab00]"],
  ["opened", "bg-green-100 text-green-700", "bg-[#71dd37]"],
  ["bounced", "bg-red-100 text-red-700", "bg-[#ff3e1d]"],
];

// `delivered` here means delivered but not opened, so the segments add up to the total
export function emailCounts(report) {
  const summary = report?.summary;
  if (!summary) return null;
  const total = summary.emails_sent ?? 0;
  const { hard_bounces: hard = 0, soft_bounces: soft = 0, syntax_errors: syntax = 0 } = summary.bounces ?? {};
  const bounced = hard + soft + syntax;
  const opened = summary.opens?.unique_opens ?? 0;
  return { total, queued: 0, sent: 0, delivered: Math.max(0, total - bounced - opened), opened, bounced };
}

export function emailMessages(report) {
  if (!report) return [];
  const opens = new Map((report.opens ?? []).map((o) => [o.email, o]));
  const bounces = new Map((report.bounces ?? []).map((b) => [b.email, b]));
  const emails = new Set([...(report.recipients ?? []), ...opens.keys(), ...bounces.keys()]);

  return [...emails].map((email) => {
    const bounce = bounces.get(email);
    const open = opens.get(email);
    return {
      id: email,
      email,
      status: bounce ? "bounced" : open ? "opened" : "delivered",
      updatedAt: formatDateTime(bounce?.time ?? open?.details?.at(-1)?.timestamp ?? report.summary?.send_time, "—"),
      error: bounce ? bounce.detail || "Bounced" : "",
    };
  });
}
