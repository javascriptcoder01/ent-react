// ================= Bill Book helpers =================
// Pure helpers (money, status, periods, trend keys) and small DB helpers (defaults, entry numbers).
// All dates are India time (+05:30) and "YYYY-MM-DD" strings.
import moment from "moment";
import { Op } from "sequelize";
import { BillAccount, BillCategory, BillEntry } from "../models/BillBookSchema.js";

// ---------- Time ----------
export const TZ_OFFSET = "+05:30";
export const today = () => moment().utcOffset(TZ_OFFSET);

const DATE = "YYYY-MM-DD";
const parseDate = (value) => moment(String(value ?? ""), DATE, true); // strict: "2026-02-30" is invalid

// ---------- Money / status ----------
/** Number rounded to 2 decimals; accepts strings from DECIMAL columns ("1250.50"). */
export function toMoney(value) {
  const n = Number(value) || 0;
  return Math.round(n * 100) / 100;
}

/** UNPAID / PARTIAL / PAID from the total and the amount paid so far. */
export function deriveStatus(total, paid) {
  const t = toMoney(total);
  const p = toMoney(paid);
  if (p <= 0) return "UNPAID";
  if (p >= t) return "PAID";
  return "PARTIAL";
}

// ---------- Periods ----------
export const MIN_YEAR = 2021;
export const MAX_CUSTOM_DAYS = 1830; // about 5 years

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

/**
 * Report period from the query string.
 *   period=month  (default) month=YYYY-MM          -> that calendar month
 *   period=year   year=YYYY                         -> 1 Jan – 31 Dec
 *   period=custom from=YYYY-MM-DD to=YYYY-MM-DD     -> that range (at most MAX_CUSTOM_DAYS days)
 * -> { type, from, to, label }. Invalid input throws an Error with status 400.
 */
export function resolvePeriod(query = {}) {
  const type = query.period || "month";
  const now = today();

  if (type === "month") {
    const text = query.month || now.format("YYYY-MM");
    const start = moment(String(text), "YYYY-MM", true);
    if (!start.isValid() || start.year() < MIN_YEAR || start.year() > now.year()) throw badRequest("Select a valid month.");
    return { type, from: start.format(DATE), to: start.clone().endOf("month").format(DATE), label: start.format("MMMM YYYY") };
  }

  if (type === "year") {
    const year = Number(query.year || now.year());
    if (!Number.isInteger(year) || year < MIN_YEAR || year > now.year()) throw badRequest(`Year must be between ${MIN_YEAR} and ${now.year()}.`);
    return { type, from: `${year}-01-01`, to: `${year}-12-31`, label: String(year) };
  }

  if (type === "custom") {
    const from = parseDate(query.from);
    const to = parseDate(query.to);
    if (!from.isValid()) throw badRequest("Select a valid From date.");
    if (!to.isValid()) throw badRequest("Select a valid To date.");
    if (from.isAfter(to)) throw badRequest("From date cannot be after To date.");
    if (to.diff(from, "days") + 1 > MAX_CUSTOM_DAYS) throw badRequest("The date range cannot be longer than 5 years.");
    return { type, from: from.format(DATE), to: to.format(DATE), label: `${from.format("DD MMM YYYY")} – ${to.format("DD MMM YYYY")}` };
  }

  throw badRequest("Period must be month, year or custom.");
}

/** The period of the same length right before `period`: previous month / previous year / same number of days. */
export function previousPeriod(period) {
  const from = parseDate(period.from);
  if (period.type === "month") {
    const start = from.clone().subtract(1, "month").startOf("month");
    return { from: start.format(DATE), to: start.clone().endOf("month").format(DATE) };
  }
  if (period.type === "year") {
    const year = from.year() - 1;
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }
  const days = parseDate(period.to).diff(from, "days") + 1;
  const to = from.clone().subtract(1, "day");
  return { from: to.clone().subtract(days - 1, "days").format(DATE), to: to.format(DATE) };
}

/** Chart granularity: days for a month, months for a year; custom = days up to 62 days, else months. */
export function trendUnit(period) {
  if (period.type === "month") return "day";
  if (period.type === "year") return "month";
  return parseDate(period.to).diff(parseDate(period.from), "days") + 1 <= 62 ? "day" : "month";
}

/**
 * Every point of the chart, so empty days / months can be filled with 0.
 * day -> [{ key: "2026-12-01", label: "01 Dec" }], month -> [{ key: "2026-12", label: "Dec 2026" }]
 */
export function buildTrendKeys(period, unit = trendUnit(period)) {
  const end = parseDate(period.to);
  const cursor = parseDate(period.from);
  const keys = [];
  if (unit === "month") {
    cursor.startOf("month");
    while (!cursor.isAfter(end, "month")) {
      keys.push({ key: cursor.format("YYYY-MM"), label: cursor.format("MMM YYYY") });
      cursor.add(1, "month");
    }
    return keys;
  }
  while (!cursor.isAfter(end, "day")) {
    keys.push({ key: cursor.format(DATE), label: cursor.format("DD MMM") });
    cursor.add(1, "day");
  }
  return keys;
}

/** 1 April of the current Indian financial year, "YYYY-MM-DD". */
export function financialYearStart() {
  const now = today();
  const year = now.month() >= 3 ? now.year() : now.year() - 1;
  return `${year}-04-01`;
}

// ---------- Defaults ----------
export const DEFAULT_CATEGORIES = [
  { type: "DEBIT", name: "Office Rent", color: "#6366F1" },
  { type: "DEBIT", name: "Salaries", color: "#0EA5E9" },
  { type: "DEBIT", name: "Vendor Payments", color: "#F97316" },
  { type: "DEBIT", name: "Hotel and Venue", color: "#A855F7" },
  { type: "DEBIT", name: "Travel", color: "#14B8A6" },
  { type: "DEBIT", name: "Marketing", color: "#EC4899" },
  { type: "DEBIT", name: "Utilities", color: "#EAB308" },
  { type: "DEBIT", name: "Office Supplies", color: "#64748B" },
  { type: "DEBIT", name: "Taxes and Fees", color: "#EF4444" },
  { type: "DEBIT", name: "Miscellaneous", color: "#78716C" },
  { type: "CREDIT", name: "Client Payment", color: "#22C55E" },
  { type: "CREDIT", name: "Event Advance", color: "#10B981" },
  { type: "CREDIT", name: "Refund Received", color: "#3B82F6" },
  { type: "CREDIT", name: "Other Income", color: "#84CC16" },
];

/**
 * First use of Bill Book in an app: create the default categories and a "Cash" account.
 * The page asks for categories and accounts at the same time, so two requests can get here together:
 * ignoreDuplicates lets the second one skip rows the first one already created (unique keys) instead of failing.
 */
export async function ensureDefaults(appId, username) {
  if ((await BillCategory.count({ where: { app_id: appId } })) === 0) {
    await BillCategory.bulkCreate(
      DEFAULT_CATEGORIES.map((c) => ({ ...c, app_id: appId, status: "Active", created_by: username })),
      { ignoreDuplicates: true },
    );
  }
  if ((await BillAccount.count({ where: { app_id: appId } })) === 0) {
    await BillAccount.bulkCreate([{ app_id: appId, name: "Cash", type: "CASH", opening_balance: 0, status: "Active", created_by: username }], { ignoreDuplicates: true });
  }
}

// ---------- Entry numbers ----------
/**
 * Next number for a new entry: "DR-2026-00001" (DEBIT) / "CR-2026-00001" (CREDIT), per app and year of the entry date.
 * Counts soft-deleted entries too, so a number is never reused. Call it inside the transaction that creates the entry.
 */
export async function nextEntryNo(appId, type, entryDate, transaction) {
  const prefix = `${type === "CREDIT" ? "CR" : "DR"}-${String(entryDate).slice(0, 4)}-`;
  const last = await BillEntry.findOne({
    where: { app_id: appId, entry_no: { [Op.like]: `${prefix}%` } },
    order: [["entry_no", "DESC"]],
    attributes: ["entry_no"],
    paranoid: false,
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });
  const next = (last ? Number(last.entry_no.slice(prefix.length)) || 0 : 0) + 1;
  return `${prefix}${String(next).padStart(5, "0")}`;
}

// ---------- Change log ----------
/** Editable entry fields, compared by diffChanges() for the change log. */
export const ENTRY_FIELDS = [
  "type",
  "entry_date",
  "category_id",
  "account_id",
  "party_type",
  "party_id",
  "party_name",
  "bill_no",
  "lead_id",
  "description",
  "reference_no",
  "amount",
  "tax_amount",
  "total_amount",
  "paid_amount",
  "payment_status",
  "payment_date",
  "due_date",
  "attachment",
  "notes",
];

const MONEY_FIELDS = new Set(["amount", "tax_amount", "total_amount", "paid_amount", "opening_balance"]);
const DATE_FIELDS = new Set(["entry_date", "due_date", "payment_date"]);

const comparable = (field, value) => {
  if (value === undefined || value === null || value === "") return null;
  if (MONEY_FIELDS.has(field)) return toMoney(value);
  if (DATE_FIELDS.has(field)) return moment(value).isValid() ? moment(value).format(DATE) : String(value);
  return String(value);
};

/** { field: [old, new] } for the fields whose value changed; null when nothing changed. */
export function diffChanges(before = {}, after = {}, fields = ENTRY_FIELDS) {
  const changes = {};
  for (const field of fields) {
    if (!(field in after)) continue;
    const oldValue = comparable(field, before[field]);
    const newValue = comparable(field, after[field]);
    if (oldValue !== newValue) changes[field] = [oldValue, newValue];
  }
  return Object.keys(changes).length ? changes : null;
}
