// // utils/waStatus.js  (NEW file) - pure helpers, no database
// // Reads one Authkey delivery event (any reasonable field names) and decides how a recipient row should change.

// const norm = (k) => String(k).toLowerCase().replace(/[^a-z0-9]/g, "");
// const text = (v) => (v === undefined || v === null ? "" : String(v).trim());

// const FIELDS = {
//     mobile: ["mobile", "mobileno", "number", "phone", "to", "recipient", "msisdn"],
//     status: ["status", "state", "messagestatus", "deliverystatus", "dlrstatus"],
//     logId: ["logid", "messageid", "msgid", "requestid", "id"],
//     reason: ["reason", "error", "errormessage", "errorreason", "failurereason", "remark", "description", "metadlr"],
//     time: ["time", "timestamp", "datetime", "date"],
// };

// // query + body (+ one level of body.data) -> { mobile, status, logId, reason, time }
// export function parseEvent(query = {}, body = {}) {
//     const inner = body && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : {};
//     const flat = {};
//     for (const src of [query, body, inner]) {
//         if (!src || typeof src !== "object" || Array.isArray(src)) continue;
//         for (const [k, v] of Object.entries(src)) if (v !== "" && v !== null && typeof v !== "object") flat[norm(k)] = v;
//     }
//     const out = {};
//     for (const [field, names] of Object.entries(FIELDS)) {
//         const hit = names.find((n) => flat[n] !== undefined);
//         out[field] = hit ? text(flat[hit]) : "";
//     }
//     return out;
// }

// // Authkey status text -> one of: sent | delivered | read | failed | null (ignore)
// export function mapStatus(raw) {
//     const s = text(raw).toLowerCase();
//     if (!s) return null;
//     if (/fail|undeliver|reject|error|invalid|expire|block/.test(s)) return "failed";
//     if (s.includes("read") || s.includes("seen")) return "read";
//     if (s.includes("deliver")) return "delivered";
//     if (/sent|submit|accept|queue/.test(s)) return "sent";
//     return null;
// }

// const RANK = { sent: 1, delivered: 2, read: 3 };

// // Returns the fields to save, or null when nothing should change. Status only moves forward.
// export function nextState(current, target, reason = "") {
//     if (!target || target === "sent") return null;
//     if (target === "failed") {
//         return current === "sent" ? { status: "failed", error: (reason || "Delivery failed").slice(0, 500) } : null;
//     }
//     if (RANK[current] && RANK[target] > RANK[current]) return { status: target, error: null };
//     return null;
// }

// // Authkey / Meta failure text -> short message for the Error column
// export function friendlyReason(raw) {
//     const s = text(raw);
//     if (!s) return "";
//     if (/^invalid recipient/i.test(s)) return "Not on WhatsApp (Invalid Recipient)";
//     if (/^per-user messaging rate limit/i.test(s)) return "Meta rate limit (try again later)";
//     if (/experiment/i.test(s)) return "Meta experiment block (try again later)";
//     return s.slice(0, 200);
// }

// utils/waStatus.js  (NEW file) - pure helpers, no database
// Reads one Authkey delivery event (any reasonable field names) and decides how a recipient row should change.

const norm = (k) => String(k).toLowerCase().replace(/[^a-z0-9]/g, "");
const text = (v) => (v === undefined || v === null ? "" : String(v).trim());

const FIELDS = {
    mobile: ["mobile", "mobileno", "number", "phone", "to", "recipient", "msisdn"],
    status: ["status", "state", "messagestatus", "deliverystatus", "dlrstatus"],
    logId: ["logid", "messageid", "msgid", "requestid", "id"],
    reason: ["reason", "error", "errormessage", "errorreason", "failurereason", "remark", "description", "metadlr"],
    time: ["time", "timestamp", "datetime", "date"],
};

// query + body (+ one level of body.data) -> { mobile, status, logId, reason, time }
export function parseEvent(query = {}, body = {}) {
    const inner = body && typeof body.data === "object" && !Array.isArray(body.data) ? body.data : {};
    const flat = {};
    for (const src of [query, body, inner]) {
        if (!src || typeof src !== "object" || Array.isArray(src)) continue;
        for (const [k, v] of Object.entries(src)) if (v !== "" && v !== null && typeof v !== "object") flat[norm(k)] = v;
    }
    const out = {};
    for (const [field, names] of Object.entries(FIELDS)) {
        const hit = names.find((n) => flat[n] !== undefined);
        out[field] = hit ? text(flat[hit]) : "";
    }
    return out;
}

// Authkey status text -> one of: sent | delivered | read | failed | null (ignore)
export function mapStatus(raw) {
    const s = text(raw).toLowerCase();
    if (!s) return null;
    if (/fail|undeliver|reject|error|invalid|expire|block/.test(s)) return "failed";
    if (s.includes("read") || s.includes("seen")) return "read";
    if (s.includes("deliver")) return "delivered";
    if (/sent|submit|accept|queue/.test(s)) return "sent";
    return null;
}

const RANK = { sent: 1, delivered: 2, read: 3 };

// Text saved when Authkey says "failed" but sends no reason (the report import replaces it with the real reason)
export const GENERIC_FAIL = "Delivery failed (reason not sent by Authkey)";
const isGenericFail = (e) => !e || e === GENERIC_FAIL || e === "Delivery failed";

// Returns the fields to save, or null when nothing should change. Status only moves forward.
export function nextState(current, target, reason = "", currentError = "") {
    if (!target || target === "sent") return null;
    if (target === "failed") {
        if (current === "sent") return { status: "failed", error: (reason || GENERIC_FAIL).slice(0, 500) };
        // already failed with no real reason: only the reason is filled in
        if (current === "failed" && reason && isGenericFail(currentError)) return { error: reason.slice(0, 500) };
        return null;
    }
    if (RANK[current] && RANK[target] > RANK[current]) return { status: target, error: null };
    return null;
}

// Authkey / Meta failure text -> short message for the Error column
export function friendlyReason(raw) {
    const s = text(raw);
    if (!s) return "";
    if (/^invalid recipient/i.test(s)) return "Not on WhatsApp (Invalid Recipient)";
    if (/^per-user messaging rate limit/i.test(s)) return "Meta rate limit (try again later)";
    if (/experiment/i.test(s)) return "Meta experiment block (try again later)";
    return s.slice(0, 200);
}