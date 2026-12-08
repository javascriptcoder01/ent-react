// Frontend helpers for WhatsApp Bulk. Number and variable rules mirror config/whatsapp.js on the server.
import { getErrorMessage } from "./errorHandler";

export const BODY_LIMIT = 1024;
export const MAX_RECIPIENTS = 5000; // per campaign, same as the server

export const TEMPLATE_STATUS_TONE = {
  Approved: "bg-green-100 text-green-700",
  Pending: "bg-amber-100 text-amber-700",
  Rejected: "bg-red-100 text-red-700",
};

export const errorText = (error, fallback) => getErrorMessage(error, fallback);

export const countVariables = (body = "") => new Set(body.match(/\{\{\d+\}\}/g) ?? []).size;

// Replaces {{1}}.. with the typed values; empty ones stay visible as placeholders
export const fillBody = (body = "", vars = []) => body.replace(/\{\{(\d+)\}\}/g, (match, n) => vars[n - 1] || match);

export function toIndianMobile(phone) {
  let d = String(phone ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

// One number per line / comma / semicolon / tab. "98765 43210" is one number, two full numbers are two.
export function parseNumbers(text = "") {
  const tokens = text
    .split(/[\n\r,;\t]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .flatMap((t) => (!toIndianMobile(t) && t.replace(/\D/g, "").length > 12 ? t.split(/\s+/) : [t]));

  const unique = new Set();
  let invalid = 0;
  let duplicates = 0;
  for (const token of tokens) {
    const mobile = toIndianMobile(token);
    if (!mobile) invalid += 1;
    else if (unique.has(mobile)) duplicates += 1;
    else unique.add(mobile);
  }
  return { valid: [...unique], invalid, duplicates };
}

// Keeps only phone-like cells, so name / serial / header columns are ignored
const isPhoneCell = (value) => /^[+\d\s().-]+$/.test(value) && value.replace(/\D/g, "").length >= 7;

export async function readNumbersFile(file) {
  let cells;
  if (/\.xlsx?$/i.test(file.name)) {
    const XLSX = await import("xlsx"); // loaded only when an Excel file is chosen
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    cells = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true }).flat();
  } else {
    cells = (await file.text()).split(/[\n\r,;\t]+/);
  }
  return cells
    .map((cell) => String(cell ?? "").replace(/"/g, "").trim())
    .filter(isPhoneCell)
    .join("\n");
}
