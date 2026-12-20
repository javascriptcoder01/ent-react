// config/whatsapp.js

// ---------- Authkey endpoints / settings ----------
export const AUTHKEY = {
    BULK_URL: "https://console.authkey.io/restapi/requestjson_v2.0.php",
    LIST_URL: "https://console.authkey.io/restapi/getAllTemplate.php",
    COUNTRY_CODE: "91",
    TIMEOUT_MS: 30000,
};
export const BATCH_SIZE = 200; // numbers per Authkey bulk call
export const MAX_RECIPIENTS = 5000; // per campaign
export const MAX_DELAY_MS = 60000; // largest gap a user can set between two messages
export const PACED_BUDGET_MS = 20000; // with a delay, one process call keeps sending for at most this long
export const BODY_LIMIT = 1024;

// Verify these status codes against your Authkey console
const STATUS = { 0: "Pending", 1: "Approved", 2: "Rejected", 3: "Pending", 4: "Rejected" };
const LANG = { en: "English", en_US: "English (US)", hi: "Hindi" };

export const COST_PER_MESSAGE = 0.95; // INR charged by Authkey per WhatsApp message

export const isAuthkeyConfigured = () => Boolean(process.env.AUTHKEY_API_KEY);

// ---------- One HTTP helper for every Authkey call ----------
async function authkeyPost(url, body) {
    const res = await fetch(url, {
        method: "POST",
        headers: {
            Authorization: `Basic ${process.env.AUTHKEY_API_KEY}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(AUTHKEY.TIMEOUT_MS),
    });
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch { /* plain text */ }
    return { ok: res.ok, status: res.status, data };
}

// ---------- Wallet balance ----------
const BALANCE = { URL: "https://authkey.io/restapi/getbalance.php", CACHE_MS: 4000 };
let balanceCache = { at: 0, value: null, pending: null };

// Returns { balance, currency }. Results are cached for a few seconds and concurrent calls share one request,
// so many open browsers never send more than one request per cache window to Authkey.
export function fetchBalance({ force = false } = {}) {
    const now = Date.now();
    if (!force && balanceCache.value && now - balanceCache.at < BALANCE.CACHE_MS) return Promise.resolve(balanceCache.value);
    if (balanceCache.pending) return balanceCache.pending;

    balanceCache.pending = (async () => {
        try {
            const url = `${BALANCE.URL}?authkey=${encodeURIComponent(process.env.AUTHKEY_API_KEY)}`;
            const res = await fetch(url, { method: "POST", signal: AbortSignal.timeout(AUTHKEY.TIMEOUT_MS) });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.success || !Number.isFinite(Number(data.balance))) {
                throw Object.assign(new Error("Could not fetch balance from Authkey"), { status: 502 });
            }
            balanceCache = { at: Date.now(), value: { balance: Number(data.balance), currency: data.currency ?? "INR" }, pending: null };
            return balanceCache.value;
        } finally {
            balanceCache.pending = null;
        }
    })();
    return balanceCache.pending;
}

// Throws (status 402) when the wallet cannot pay for `count` messages.
// If Authkey cannot be reached the check is skipped, so a balance outage never blocks sending.
export async function assertBalance(count) {
    let balance;
    try {
        ({ balance } = await fetchBalance({ force: true }));
    } catch (err) {
        console.error("BALANCE CHECK SKIPPED:", err.message);
        return;
    }
    const needed = Math.round(count * COST_PER_MESSAGE * 100) / 100;
    if (balance < needed) {
        throw Object.assign(
            new Error(`Insufficient Authkey balance. Required: ₹${needed.toFixed(2)} for ${count} message(s), available: ₹${balance.toFixed(2)}`),
            { status: 402 },
        );
    }
}

// ---------- Templates: fetch all from Authkey ----------
export async function fetchTemplates() {
    const { ok, data } = await authkeyPost(AUTHKEY.LIST_URL, { channel: "whatsapp" });
    if (!ok || !data?.status || !Array.isArray(data.data)) {
        throw Object.assign(new Error("Could not fetch templates from Authkey"), { status: 502 });
    }
    return data.data.map((t) => ({
        wid: String(t.wid),
        name: t.temp_name,
        body: t.temp_body ?? "",
        category: ["Marketing", "Utility", "Authentication"].includes(t.temp_category) ? t.temp_category : "Marketing",
        language: LANG[t.temp_language] ?? t.temp_language ?? "English",
        status: STATUS[t.temp_status] ?? "Pending",
    }));
}

// ---------- Campaign: send one batch (max BATCH_SIZE) ----------
export function sendBatch({ wid, type, headerUrl, recipients }) {
    return authkeyPost(AUTHKEY.BULK_URL, {
        version: "2.0",
        country_code: AUTHKEY.COUNTRY_CODE,
        wid,
        type,
        data: recipients.map((r) => ({
            mobile: r.mobile,
            ...(r.bodyValues && Object.keys(r.bodyValues).length ? { bodyValues: r.bodyValues } : {}),
            ...(type === "media" ? { headerValues: { headerData: headerUrl } } : {}),
        })),
    });
}

// ---------- Shared helpers ----------
export const countVariables = (body = "") => new Set(body.match(/\{\{\d+\}\}/g) ?? []).size;

export function toIndianMobile(phone) {
    let d = String(phone ?? "").replace(/\D/g, "");
    if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
    if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
    return /^[6-9]\d{9}$/.test(d) ? d : null;
}

// Returns "" when valid, otherwise the error message
export function validateTemplate(t = {}) {
    if (!t.wid?.trim()) return "Template ID is required";
    if (!/^[a-z0-9_]+$/.test(t.name ?? "")) return "Name: lowercase letters, numbers and _ only";
    if (!["Marketing", "Utility", "Authentication"].includes(t.category)) return "Invalid category";
    if (!["text", "media"].includes(t.type)) return "Invalid type";
    if (!["Approved", "Pending", "Rejected"].includes(t.status)) return "Invalid status";
    if (t.type === "media" && !["image", "video", "document"].includes(t.headerFormat)) return "Header format is required";
    if (t.headerUrl && !t.headerUrl.startsWith("https://")) return "Media URL must start with https://";
    if (!t.body?.trim() || t.body.length > BODY_LIMIT) return `Body is required (max ${BODY_LIMIT})`;
    if ((t.footer ?? "").length > 60) return "Footer max 60 characters";
    for (const b of t.buttons ?? []) {
        if (!["call", "url", "quick_reply"].includes(b.kind) || !b.text?.trim()) return "Invalid button";
        if (b.kind === "call" && !/^\+?\d{10,15}$/.test(b.value ?? "")) return "Invalid button phone";
        if (b.kind === "url" && !b.value?.startsWith("https://")) return "Button URL must start with https://";
    }
    return "";
}

// Only the editable template fields (never app_id / wid / createdBy from the body)
export const pickTemplate = (b) => ({
    name: b.name.trim(),
    category: b.category,
    type: b.type,
    headerFormat: b.type === "media" ? b.headerFormat : null,
    headerUrl: b.type === "media" ? b.headerUrl || null : null,
    language: b.language || "English",
    status: b.status,
    body: b.body.trim(),
    footer: b.footer || null,
    buttons: b.buttons ?? [],
});