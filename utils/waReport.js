// utils/waReport.js  (NEW file) - reads an Authkey WhatsApp report (.xlsx / .csv) and matches it to campaign recipients
import moment from "moment";
import * as XLSX from "xlsx";
import { toIndianMobile } from "../config/whatsapp.js";
import { friendlyReason, mapStatus, nextState } from "./waStatus.js";

export class ReportFileError extends Error { }

const norm = (k) => String(k ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const IST_OFFSET_MS = 330 * 60000; // Authkey shows India time without a time zone
const MATCH_WINDOW_MS = 60 * 60000; // a report row counts for a recipient only if sent within 1 hour of it

// Excel date serial or text -> real instant (ms), reading the wall clock as India time
function istToMs(value) {
    let wall = null;
    if (typeof value === "number") wall = Math.round((value - 25569) * 86400000);
    else if (value) {
        const m = moment.utc(String(value).trim(), ["YYYY-MM-DD HH:mm:ss", "YYYY-MM-DD HH:mm", "DD-MM-YYYY HH:mm:ss", "DD-MM-YYYY HH:mm", "DD/MM/YYYY HH:mm:ss", "DD/MM/YYYY HH:mm"], true);
        if (m.isValid()) wall = m.valueOf();
    }
    return wall === null ? null : wall - IST_OFFSET_MS;
}

// -> [{ mobile, status, reason, submitMs }]  (every sheet of the file is read)
export function parseAuthkeyReport(buffer) {
    let workbook;
    try {
        workbook = XLSX.read(buffer, { type: "buffer" });
    } catch {
        throw new ReportFileError("Could not read the file. Upload the .xlsx or .csv report downloaded from Authkey.");
    }

    const out = [];
    for (const name of workbook.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, raw: true, defval: "", blankrows: false });
        const [head = [], ...data] = rows;
        const col = {};
        head.forEach((h, i) => { const k = norm(h); if (k && !(k in col)) col[k] = i; });
        if (!("mobile" in col) || !("status" in col)) continue; // not a report sheet

        for (const row of data) {
            const raw = row[col.mobile];
            const mobile = toIndianMobile(typeof raw === "number" ? String(Math.round(raw)) : raw);
            const status = mapStatus(row[col.status]);
            if (!mobile || !status) continue;
            out.push({
                mobile,
                status,
                reason: friendlyReason(row[col.metadlr]),
                submitMs: "submittime" in col ? istToMs(row[col.submittime]) : null,
            });
        }
    }
    if (!out.length) throw new ReportFileError("No WhatsApp rows found. Use the report downloaded from the Authkey WhatsApp reports page.");
    return out;
}

// recipients: rows with { id, mobile, status, error, sentAt }. Returns [{ id, change }] for rows that must be updated.
export function planUpdates(recipients, reportRows) {
    const byMobile = new Map();
    for (const r of reportRows) (byMobile.get(r.mobile) ?? byMobile.set(r.mobile, []).get(r.mobile)).push(r);

    const plan = [];
    let notInReport = 0;
    for (const rec of recipients) {
        const candidates = byMobile.get(rec.mobile);
        if (!candidates) { notInReport += 1; continue; }

        const sentMs = rec.sentAt ? new Date(rec.sentAt).getTime() : null;
        let best = null;
        let bestGap = Infinity;
        for (const c of candidates) {
            const gap = sentMs !== null && c.submitMs !== null ? Math.abs(c.submitMs - sentMs) : candidates.length === 1 ? 0 : Infinity;
            if (gap < bestGap) { best = c; bestGap = gap; }
        }
        if (!best || bestGap > MATCH_WINDOW_MS) { notInReport += 1; continue; }

        const change = nextState(rec.status, best.status, best.reason, rec.error);
        if (change) plan.push({ id: rec.id, change });
    }
    return { plan, notInReport };
}