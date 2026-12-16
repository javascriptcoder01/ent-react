// ================= Bill Book: personal Daily Ledger =================

import moment from "moment";
import { fn, col, Op, UniqueConstraintError } from "sequelize";
import * as XLSX from "xlsx";
import { sequelize } from "../db.js";
import { LedgerActivityLog, LedgerEntry, LedgerEntryReceipt, LedgerExpenseName, LedgerParty } from "../models/BillBookLedgerSchema.js";
import { loadUserPermissions } from "../utils/dashboardAccess.js";
import { partyFigures, runningLedger, sumMoney } from "../utils/ledgerCalc.js";
import { htmlToPdf } from "../utils/pdf.js";

const DATE = "YYYY-MM-DD";
const TZ = "+05:30";
const ENTRY_TYPES = ["PAYMENT_IN", "EXPENSE", "REFUND"];
const PARTY_STATUSES = ["OPEN", "SETTLED", "CANCELLED"];
const MAX_AMOUNT = 999999999999.99; // DECIMAL(14,2)
const MAX_RANGE_DAYS = 366;
const RECENT_ROWS = 10;

const today = () => moment().utcOffset(TZ).format(DATE);
const toMoney = (v) => Math.round((Number(v) || 0) * 100) / 100;

// ---------- Errors ----------
class LedgerError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function handleError(res, error, context) {
  if (error instanceof LedgerError) return res.status(error.status).json({ success: false, message: error.message });
  console.error(`Daily Ledger - ${context}:`, error);
  return res.status(500).json({ success: false, message: "Internal server error" });
}

// ---------- Access ----------
/** Only master admins may use the ledger (server-side; the UI only hides the tab). */
export const requireLedgerOwner = async (req, res, next) => {
  try {
    const { isMaster } = await loadUserPermissions(req.user);
    if (!isMaster) return res.status(403).json({ success: false, message: "The Daily Ledger is private to the owner." });
    next();
  } catch (error) {
    handleError(res, error, "access check");
  }
};

// ---------- Duplicate-save guard ----------
// The UI sends a new X-Request-Id for every save. A second request with the same id (double click, retry)
// gets the first response back instead of saving again. Kept in memory for 10 minutes.
const REQUEST_TTL_MS = 10 * 60 * 1000;
const seenRequests = new Map();

export const preventDuplicateSave = (req, res, next) => {
  const requestId = String(req.get("X-Request-Id") ?? "").slice(0, 100);
  if (!requestId) return next();
  const key = `${req.user.app_id}:${req.user.id}:${requestId}`;
  const now = Date.now();
  for (const [k, v] of seenRequests) if (now - v.at > REQUEST_TTL_MS) seenRequests.delete(k);

  const seen = seenRequests.get(key);
  if (seen?.response) return res.status(seen.response.status).json(seen.response.body);
  if (seen) return res.status(409).json({ success: false, message: "This entry is already being saved." });

  seenRequests.set(key, { at: now });
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode < 400) seenRequests.set(key, { at: now, response: { status: res.statusCode, body } });
    else seenRequests.delete(key); // a failed save may be tried again
    return json(body);
  };
  next();
};

// ---------- Validation ----------
const text = (value) => String(value ?? "").trim().replace(/\s+/g, " ");

function requiredText(value, label, max) {
  const t = text(value);
  if (!t || t.length > max) throw new LedgerError(`${label} must be 1 to ${max} characters long.`);
  return t;
}
function optionalText(value, label, max) {
  const t = text(value);
  if (t.length > max) throw new LedgerError(`${label} can be at most ${max} characters long.`);
  return t || null;
}
function amountOf(value, label, { allowZero = false } = {}) {
  const raw = String(value ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) throw new LedgerError(`${label} must be a number with at most 2 decimals.`);
  const n = Number(raw);
  if (n > MAX_AMOUNT) throw new LedgerError(`${label} is too large.`);
  if (allowZero ? n < 0 : n <= 0) throw new LedgerError(`${label} must be ${allowZero ? "0 or more" : "more than 0"}.`);
  return n;
}
function dateOf(value, label) {
  const date = moment(String(value ?? ""), DATE, true);
  if (!date.isValid()) throw new LedgerError(`${label} must be a valid date.`);
  const d = date.format(DATE);
  if (d > today()) throw new LedgerError(`${label} cannot be in the future.`);
  return d;
}
function idOf(value, label = "id") {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new LedgerError(`Invalid ${label}.`);
  return id;
}
function oneOf(value, allowed, label) {
  if (!allowed.includes(value)) throw new LedgerError(`${label} must be one of: ${allowed.join(", ")}.`);
  return value;
}

// Date range from ?from=&to= (both optional; max one year). Returns null when no range is given.
function rangeOf(query, { defaultMonth = false } = {}) {
  let { from, to } = query;
  if (!from && !to) {
    if (!defaultMonth) return null;
    const now = moment().utcOffset(TZ);
    from = now.clone().startOf("month").format(DATE);
    to = now.format(DATE);
  }
  const f = moment(String(from ?? ""), DATE, true);
  const t = moment(String(to ?? ""), DATE, true);
  if (!f.isValid() || !t.isValid()) throw new LedgerError("Select a valid date range.");
  if (f.isAfter(t)) throw new LedgerError("From date cannot be after To date.");
  if (t.diff(f, "days") + 1 > MAX_RANGE_DAYS) throw new LedgerError("The date range can be at most one year.");
  return { from: f.format(DATE), to: t.format(DATE) };
}

// ---------- Shared helpers ----------
const changeSet = (before, after, fields) => {
  const changes = {};
  for (const field of fields) {
    const a = before?.[field] ?? null;
    const b = after[field] ?? null;
    const same = ["amount", "deal_amount"].includes(field) ? toMoney(a) === toMoney(b) && (a === null) === (b === null) : String(a) === String(b);
    if (!same) changes[field] = [a, b];
  }
  return Object.keys(changes).length ? changes : null;
};

const writeLog = (req, { entity, entityId, partyId, action, changes }, transaction) =>
  LedgerActivityLog.create(
    { app_id: req.user.app_id, entity, entity_id: entityId, party_id: partyId ?? null, action, changes: changes ?? null, done_by: req.user.username },
    { transaction },
  );

async function findParty(appId, id, transaction) {
  const party = await LedgerParty.findOne({ where: { id: idOf(id, "party"), app_id: appId }, transaction });
  if (!party) throw new LedgerError("Party not found.", 404);
  return party;
}

/** Map<party_id, { paymentsIn, refunds, expenses }> of non-voided entries (all dates, or within range) */
async function partyTotals(appId, partyIds, range) {
  if (!partyIds.length) return new Map();
  const where = { app_id: appId, is_void: false, party_id: { [Op.in]: partyIds } };
  if (range) where.entry_date = { [Op.between]: [range.from, range.to] };
  const rows = await LedgerEntry.findAll({ where, attributes: ["party_id", "type", [fn("SUM", col("amount")), "total"]], group: ["party_id", "type"], raw: true });
  const map = new Map(partyIds.map((id) => [id, { paymentsIn: 0, refunds: 0, expenses: 0 }]));
  const key = { PAYMENT_IN: "paymentsIn", REFUND: "refunds", EXPENSE: "expenses" };
  rows.forEach((r) => (map.get(r.party_id)[key[r.type]] = toMoney(r.total)));
  return map;
}

const partyJson = (party, totals) => {
  const p = party.toJSON ? party.toJSON() : party;
  return { id: p.id, name: p.name, deal_amount: toMoney(p.deal_amount), status: p.status, createdAt: p.createdAt, ...partyFigures({ deal: p.deal_amount, ...totals }) };
};

const entryJson = (e, partyName) => {
  const d = e.toJSON ? e.toJSON() : e;
  return {
    id: d.id,
    party_id: d.party_id,
    party_name: partyName ?? d.party?.name ?? null,
    type: d.type,
    expense_name: d.expense_name,
    paid_to: d.paid_to,
    amount: toMoney(d.amount),
    entry_date: d.entry_date,
    mode: d.payment_mode ?? "CASH", // entries saved before the Mode column are Cash
    mode_details: d.mode_details ?? null,
    is_void: Boolean(d.is_void),
    voided_by: d.voided_by,
    voided_at: d.voided_at,
    created_by: d.created_by,
    createdAt: d.createdAt,
  };
};

// Saved expense names: the name used now goes up in the suggestions
async function rememberExpenseName(appId, name, transaction) {
  const [row, created] = await LedgerExpenseName.findOrCreate({
    where: { app_id: appId, name },
    defaults: { app_id: appId, name, use_count: 1, last_used_at: new Date() },
    transaction,
  });
  if (!created) await row.update({ use_count: row.use_count + 1, last_used_at: new Date() }, { transaction });
}

// ---------- Payment mode (Cash / NEFT / Cheque / UPI) ----------
// Every detail is optional: a mode can be saved with nothing filled in. A format check runs only on what was entered.
export const MAX_RECEIPT_MB = 5;
const MODES = ["CASH", "NEFT", "CHEQUE", "UPI"];
const ACCOUNT_TYPES = ["Savings", "Current", "Other"];
const UPI_SOURCES = ["GPay", "PhonePe", "Paytm", "QR Code"];
const remarkRule = (v) => (v.length <= 500 ? null : "Remark can be at most 500 characters long.");
const MODE_RULES = {
  NEFT: {
    account_number: (v) => (/^\d{6,20}$/.test(v) ? null : "Account number must be 6 to 20 digits."),
    ifsc_code: (v) => (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v) ? null : "IFSC code must be 11 characters, for example HDFC0001234."),
    account_type: (v) => (ACCOUNT_TYPES.includes(v) ? null : `A/C type must be one of: ${ACCOUNT_TYPES.join(", ")}.`),
    remark: remarkRule,
  },
  CHEQUE: {
    cheque_number: (v) => (/^\d{7}$/.test(v) ? null : "Cheque number must be 7 digits."),
    cheque_date: (v) => (moment(v, DATE, true).isValid() ? null : "Cheque date must be a valid date."), // post-dated cheques are fine
    remark: remarkRule,
  },
  UPI: {
    source: (v) => (UPI_SOURCES.includes(v) ? null : `Source must be one of: ${UPI_SOURCES.join(", ")}.`),
    utr_reference: (v) => (v.length <= 50 ? null : "UTR / UPI reference can be at most 50 characters long."),
    remark: remarkRule,
  },
};

/** Keeps only the known fields of the mode, trims them, drops empty ones and checks the format of the rest. Cash has no details. */
function cleanModeDetails(mode, raw) {
  const rules = MODE_RULES[mode];
  if (!rules) return {};
  let input = raw;
  if (typeof input === "string") {
    try {
      input = input.trim() ? JSON.parse(input) : {};
    } catch {
      throw new LedgerError("The mode details are not valid.");
    }
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) input = {};
  const out = {};
  for (const [key, check] of Object.entries(rules)) {
    let value = text(input[key]);
    if (!value) continue;
    if (key === "ifsc_code") value = value.toUpperCase();
    const problem = check(value);
    if (problem) throw new LedgerError(problem);
    out[key] = value;
  }
  return out;
}

/** The receipt is checked by its first bytes, not by the name or type the browser sent. */
function receiptMime(file) {
  const b = file.buffer;
  if (file.size > MAX_RECEIPT_MB * 1024 * 1024) throw new LedgerError(`The receipt is too large. The maximum size is ${MAX_RECEIPT_MB} MB.`);
  if (b?.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b?.length > 5 && b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  throw new LedgerError("Only JPEG, JPG or PDF files are allowed.");
}

// "account_number: 1234, receipt: slip.pdf" — readable text for the activity log
const detailsText = (d) =>
  Object.entries(d ?? {})
    .map(([k, v]) => `${k}: ${k === "receipt" ? v?.name : v}`)
    .join(", ") || null;

// =====================================================================
// Handlers
// =====================================================================

// GET /ledger/access — the UI shows the ledger tab only when this answers 200
export const getLedgerAccess = (req, res) => res.status(200).json({ success: true, owner: true });

// ---------- Parties ----------
const PARTY_FIELDS = ["name", "deal_amount", "status"];

function readParty(body, existing) {
  return {
    name: requiredText(body.name ?? existing?.name, "Party name", 150),
    deal_amount: amountOf(body.deal_amount ?? existing?.deal_amount, "Deal amount", { allowZero: true }),
    status: oneOf(body.status ?? existing?.status ?? "OPEN", PARTY_STATUSES, "Status"),
  };
}

// GET /ledger/parties?status=&q= -> every party with its figures (all dates)
export const listParties = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const where = { app_id: appId };
    if (req.query.status) where.status = oneOf(req.query.status, PARTY_STATUSES, "Status");
    if (text(req.query.q)) where.name = { [Op.like]: `%${text(req.query.q).replace(/[\\%_]/g, (c) => `\\${c}`)}%` };
    const parties = await LedgerParty.findAll({ where, order: [["status", "ASC"], ["name", "ASC"]] });
    const totals = await partyTotals(appId, parties.map((p) => p.id));
    return res.status(200).json({ success: true, parties: parties.map((p) => partyJson(p, totals.get(p.id))) });
  } catch (error) {
    return handleError(res, error, "list parties");
  }
};

// POST /ledger/parties { name, deal_amount, status? }
export const createParty = async (req, res) => {
  try {
    const fields = readParty(req.body ?? {});
    const party = await sequelize.transaction(async (transaction) => {
      const created = await LedgerParty.create({ ...fields, app_id: req.user.app_id, created_by: req.user.username, updated_by: req.user.username }, { transaction });
      await writeLog(req, { entity: "PARTY", entityId: created.id, partyId: created.id, action: "CREATE", changes: changeSet(null, fields, PARTY_FIELDS) }, transaction);
      return created;
    });
    return res.status(201).json({ success: true, message: "Party added successfully.", party: partyJson(party, {}) });
  } catch (error) {
    return handleError(res, error, "create party");
  }
};

// PUT /ledger/parties/:id { name, deal_amount, status } — deal and status changes are logged
export const updateParty = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const party = await findParty(appId, req.params.id);
    const fields = readParty(req.body ?? {}, party);
    const changes = changeSet(party.toJSON(), fields, PARTY_FIELDS);
    if (changes) {
      await sequelize.transaction(async (transaction) => {
        await party.update({ ...fields, updated_by: req.user.username }, { transaction });
        await writeLog(req, { entity: "PARTY", entityId: party.id, partyId: party.id, action: "UPDATE", changes }, transaction);
      });
    }
    const totals = await partyTotals(appId, [party.id]);
    return res.status(200).json({ success: true, message: "Party updated successfully.", party: partyJson(party, totals.get(party.id)) });
  } catch (error) {
    return handleError(res, error, "update party");
  }
};

// GET /ledger/parties/:id -> the party, its figures and its date-wise ledger with running balances
export const getPartyLedger = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const party = await findParty(appId, req.params.id);
    const entries = await LedgerEntry.findAll({ where: { app_id: appId, party_id: party.id }, order: [["entry_date", "ASC"], ["id", "ASC"]] });
    const rows = entries.map((e) => entryJson(e, party.name));
    const running = new Map(runningLedger(party.deal_amount, rows.filter((r) => !r.is_void)).map((r) => [r.id, r]));
    const totals = await partyTotals(appId, [party.id]);
    return res.status(200).json({
      success: true,
      party: partyJson(party, totals.get(party.id)),
      // voided rows stay visible (struck out) but have no running balance and count nowhere
      ledger: rows.map((r) => ({ ...r, balance_due: running.get(r.id)?.balance_due ?? null, advance: running.get(r.id)?.advance ?? null, cash_position: running.get(r.id)?.cash_position ?? null })),
    });
  } catch (error) {
    return handleError(res, error, "party ledger");
  }
};

// ---------- Entries ----------
const ENTRY_FIELDS = ["party_id", "type", "expense_name", "paid_to", "amount", "entry_date"];

/** Validated entry columns. Payments and refunds need a party; an expense needs an expense name (party optional). */
async function readEntry(req, existing) {
  const body = req.body ?? {};
  const pick = (key) => (body[key] !== undefined ? body[key] : existing?.[key]);
  const type = oneOf(pick("type"), ENTRY_TYPES, "Entry type");
  const rawParty = pick("party_id");
  const partyId = rawParty === null || rawParty === undefined || rawParty === "" ? null : idOf(rawParty, "party");
  if (!partyId && type !== "EXPENSE") throw new LedgerError(`Select the party for this ${type === "REFUND" ? "refund" : "payment"}.`);
  if (partyId) await findParty(req.user.app_id, partyId);

  return {
    party_id: partyId,
    type,
    expense_name: type === "EXPENSE" ? requiredText(pick("expense_name"), "Expense name", 100) : null,
    paid_to: type === "PAYMENT_IN" ? null : optionalText(pick("paid_to"), "Paid to", 150),
    amount: amountOf(pick("amount"), "Amount"),
    entry_date: dateOf(pick("entry_date"), "Entry date"),
  };
}

// POST /ledger/entries { party_id?, type, expense_name?, paid_to?, amount, entry_date }
export const createEntry = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const fields = await readEntry(req);
    const entry = await sequelize.transaction(async (transaction) => {
      const created = await LedgerEntry.create({ ...fields, payment_mode: "CASH", app_id: appId, created_by: req.user.username, updated_by: req.user.username }, { transaction });
      if (fields.expense_name) await rememberExpenseName(appId, fields.expense_name, transaction);
      await writeLog(req, { entity: "ENTRY", entityId: created.id, partyId: fields.party_id, action: "CREATE", changes: changeSet(null, fields, ENTRY_FIELDS) }, transaction);
      return created;
    });
    return res.status(201).json({ success: true, message: "Entry saved successfully.", entry: entryJson(entry) });
  } catch (error) {
    if (error instanceof UniqueConstraintError) return handleError(res, new LedgerError("Please try saving again."), "create entry");
    return handleError(res, error, "create entry");
  }
};

// PUT /ledger/entries/:id — a voided entry cannot be edited
export const updateEntry = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const entry = await LedgerEntry.findOne({ where: { id: idOf(req.params.id, "entry"), app_id: appId } });
    if (!entry) throw new LedgerError("Entry not found.", 404);
    if (entry.is_void) throw new LedgerError("A voided entry cannot be edited.");
    const fields = await readEntry(req, entry.toJSON());
    const changes = changeSet(entry.toJSON(), fields, ENTRY_FIELDS);
    if (changes) {
      await sequelize.transaction(async (transaction) => {
        await entry.update({ ...fields, updated_by: req.user.username }, { transaction });
        if (fields.expense_name && changes.expense_name) await rememberExpenseName(appId, fields.expense_name, transaction);
        await writeLog(req, { entity: "ENTRY", entityId: entry.id, partyId: fields.party_id ?? changes.party_id?.[0], action: "UPDATE", changes }, transaction);
      });
    }
    return res.status(200).json({ success: true, message: "Entry updated successfully.", entry: entryJson(entry) });
  } catch (error) {
    return handleError(res, error, "update entry");
  }
};

// POST /ledger/entries/:id/void { reason? } — no hard delete: the entry stays, marked void, and counts nowhere
export const voidEntry = async (req, res) => {
  try {
    const entry = await LedgerEntry.findOne({ where: { id: idOf(req.params.id, "entry"), app_id: req.user.app_id } });
    if (!entry) throw new LedgerError("Entry not found.", 404);
    if (entry.is_void) throw new LedgerError("This entry is already void.");
    const reason = optionalText(req.body?.reason, "Void reason", 500);
    await sequelize.transaction(async (transaction) => {
      await entry.update({ is_void: true, void_reason: reason, voided_by: req.user.username, voided_at: new Date(), updated_by: req.user.username }, { transaction });
      await writeLog(req, { entity: "ENTRY", entityId: entry.id, partyId: entry.party_id, action: "VOID", changes: { is_void: [false, true], ...(reason ? { void_reason: [null, reason] } : {}) } }, transaction);
    });
    return res.status(200).json({ success: true, message: "Entry voided. It no longer counts in any total." });
  } catch (error) {
    return handleError(res, error, "void entry");
  }
};

// PUT /ledger/entries/:id/mode  (multipart/form-data: mode, details = JSON text, receipt = file, remove_receipt = "true")
// Sets the payment mode of an entry, old or new. Only the mode fields change; amount, date and the rest stay as they are.
export const setEntryMode = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const entry = await LedgerEntry.findOne({ where: { id: idOf(req.params.id, "entry"), app_id: appId } });
    if (!entry) throw new LedgerError("Entry not found.", 404);
    if (entry.is_void) throw new LedgerError("A voided entry cannot be edited.");

    const body = req.body ?? {};
    const mode = oneOf(text(body.mode).toUpperCase(), MODES, "Mode");
    const details = cleanModeDetails(mode, body.details);
    const file = req.file ?? null;
    if (file && mode !== "UPI") throw new LedgerError("A receipt can be uploaded only for UPI.");
    const mime = file ? receiptMime(file) : null;
    const removeReceipt = String(body.remove_receipt) === "true";
    const before = entry.toJSON();
    const beforeMode = before.payment_mode ?? "CASH";

    const stored = await sequelize.transaction(async (transaction) => {
      const where = { entry_id: entry.id, app_id: appId };
      let receipt = await LedgerEntryReceipt.findOne({ where, transaction });
      const previousName = receipt?.file_name ?? null;
      if (mode !== "UPI" || (removeReceipt && !file)) {
        if (receipt) await receipt.destroy({ transaction });
        receipt = null;
      } else if (file) {
        const fileName = String(file.originalname).replace(/[\u0000-\u001f\u007f\\/]/g, "_").slice(-200) || "receipt";
        const values = { file_name: fileName, mime_type: mime, file_size: file.size, file_data: file.buffer };
        receipt = receipt ? await receipt.update(values, { transaction }) : await LedgerEntryReceipt.create({ ...values, ...where }, { transaction });
      }
      const modeDetails = receipt ? { ...details, receipt: { name: receipt.file_name, size: receipt.file_size, type: receipt.mime_type } } : details;
      const value = Object.keys(modeDetails).length ? modeDetails : null;

      const changes = {};
      if (beforeMode !== mode) changes.payment_mode = [beforeMode, mode];
      if (JSON.stringify(before.mode_details ?? null) !== JSON.stringify(value)) changes.mode_details = [detailsText(before.mode_details), detailsText(value)];
      if (file) changes.receipt_file = [previousName, receipt.file_name]; // a new file is logged even when its details look the same
      if (Object.keys(changes).length) {
        await entry.update({ payment_mode: mode, mode_details: value, updated_by: req.user.username }, { transaction });
        await writeLog(req, { entity: "ENTRY", entityId: entry.id, partyId: entry.party_id, action: "UPDATE", changes }, transaction);
      }
      return value;
    });

    return res.status(200).json({ success: true, message: "Mode saved successfully.", entry: { ...entryJson(entry), mode, mode_details: stored } });
  } catch (error) {
    return handleError(res, error, "set entry mode");
  }
};

// GET /ledger/entries/:id/receipt -> the UPI receipt file, opened in the browser
export const viewReceipt = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const entryId = idOf(req.params.id, "entry");
    const receipt = await LedgerEntryReceipt.findOne({ where: { entry_id: entryId, app_id: appId } });
    if (!receipt) throw new LedgerError("Receipt not found.", 404);
    res.setHeader("Content-Type", receipt.mime_type);
    res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(receipt.file_name)}`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    return res.send(receipt.file_data);
  } catch (error) {
    return handleError(res, error, "view receipt");
  }
};

// GET /ledger/daily?from=&to=&type=&party_id=(id|general) -> entries grouped by day with total in / out (default: this month)
export const getDailyLedger = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const range = rangeOf(req.query, { defaultMonth: true });
    const where = { app_id: appId, entry_date: { [Op.between]: [range.from, range.to] } };
    if (req.query.type) where.type = oneOf(req.query.type, ENTRY_TYPES, "Entry type");
    if (req.query.party_id === "general") where.party_id = null;
    else if (req.query.party_id) where.party_id = idOf(req.query.party_id, "party");

    const entries = await LedgerEntry.findAll({ where, include: [{ model: LedgerParty, as: "party", attributes: ["name"] }], order: [["entry_date", "DESC"], ["id", "ASC"]] });
    const days = new Map();
    for (const e of entries.map((x) => entryJson(x))) {
      const day = days.get(e.entry_date) ?? { date: e.entry_date, in: [], out: [], entries: [] };
      day.entries.push(e);
      if (!e.is_void) (e.type === "PAYMENT_IN" ? day.in : day.out).push(e.amount);
      days.set(e.entry_date, day);
    }
    const list = [...days.values()].map((d) => ({ date: d.date, total_in: sumMoney(d.in), total_out: sumMoney(d.out), entries: d.entries }));
    const totalIn = sumMoney(list.map((d) => d.total_in));
    const totalOut = sumMoney(list.map((d) => d.total_out));
    return res.status(200).json({ success: true, range, totals: { in: totalIn, out: totalOut, net: toMoney(totalIn - totalOut) }, days: list });
  } catch (error) {
    return handleError(res, error, "daily ledger");
  }
};

// GET /ledger/expense-names?q= -> up to 10 saved names, most used first
export const suggestExpenseNames = async (req, res) => {
  try {
    const q = text(req.query.q);
    const where = { app_id: req.user.app_id };
    if (q) where.name = { [Op.like]: `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` };
    const rows = await LedgerExpenseName.findAll({ where, attributes: ["name", "use_count"], order: [["use_count", "DESC"], ["last_used_at", "DESC"]], limit: 10, raw: true });
    return res.status(200).json({ success: true, names: rows.map((r) => r.name) });
  } catch (error) {
    return handleError(res, error, "expense names");
  }
};

// ---------- Dashboard ----------
// GET /ledger/dashboard?from=&to=&party_id=&status=
// Receivable, money invested and margins are always "as of today" (all dates). The date range limits
// the money received / spent cards and the recent entries.
export const getDashboard = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const range = rangeOf(req.query);
    const partyWhere = { app_id: appId };
    if (req.query.status) partyWhere.status = oneOf(req.query.status, PARTY_STATUSES, "Status");
    if (req.query.party_id) partyWhere.id = idOf(req.query.party_id, "party");

    const parties = await LedgerParty.findAll({ where: partyWhere, order: [["name", "ASC"]] });
    const ids = parties.map((p) => p.id);
    const allParties = !req.query.party_id && !req.query.status; // general expenses only make sense without a party filter

    const entryRange = range ? { entry_date: { [Op.between]: [range.from, range.to] } } : {};
    const [allTime, inRange, general, recent] = await Promise.all([
      partyTotals(appId, ids),
      partyTotals(appId, ids, range),
      allParties
        ? LedgerEntry.findAll({ where: { app_id: appId, is_void: false, party_id: null, type: "EXPENSE", ...entryRange }, attributes: [[fn("SUM", col("amount")), "total"]], raw: true })
        : [{ total: 0 }],
      LedgerEntry.findAll({
        where: { app_id: appId, ...entryRange, ...(allParties ? {} : { party_id: { [Op.in]: ids.length ? ids : [0] } }) },
        include: [{ model: LedgerParty, as: "party", attributes: ["name"] }],
        order: [["createdAt", "DESC"], ["id", "DESC"]],
        limit: RECENT_ROWS,
      }),
    ]);

    const table = parties.map((p) => partyJson(p, allTime.get(p.id)));
    const live = table.filter((p) => p.status !== "CANCELLED");
    const sumOf = (list, key) => sumMoney(list.map((p) => p[key]));
    const rangeFigures = ids.map((id) => partyFigures(inRange.get(id)));

    return res.status(200).json({
      success: true,
      range,
      cards: {
        totalReceivable: sumOf(live, "balanceDue"),
        totalReceived: sumMoney(rangeFigures.map((f) => f.received)),
        partyExpenses: sumMoney(rangeFigures.map((f) => f.expense)),
        generalExpenses: toMoney(general[0]?.total),
        moneyInvested: sumOf(table, "moneyInvested"),
        advance: sumOf(live, "advance"),
        finalMargin: sumOf(live.filter((p) => p.settled), "margin"),
        expectedMargin: sumOf(live.filter((p) => !p.settled), "margin"),
      },
      parties: table,
      recent: recent.map((e) => entryJson(e)),
    });
  } catch (error) {
    return handleError(res, error, "dashboard");
  }
};

// ---------- Activity log ----------
// GET /ledger/activity?page=&limit=&party_id=
export const getActivity = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
    const limit = Math.min(100, Math.max(10, Math.trunc(Number(req.query.limit)) || 25));
    const where = { app_id: appId };
    if (req.query.party_id) where.party_id = idOf(req.query.party_id, "party");
    const { rows, count } = await LedgerActivityLog.findAndCountAll({ where, order: [["createdAt", "DESC"], ["id", "DESC"]], limit, offset: (page - 1) * limit });
    const partyIds = [...new Set(rows.map((r) => r.party_id).filter(Boolean))];
    const names = new Map((partyIds.length ? await LedgerParty.findAll({ where: { app_id: appId, id: partyIds }, attributes: ["id", "name"], raw: true }) : []).map((p) => [p.id, p.name]));
    return res.status(200).json({
      success: true,
      logs: rows.map((r) => ({ id: r.id, entity: r.entity, entity_id: r.entity_id, party_id: r.party_id, party_name: names.get(r.party_id) ?? null, action: r.action, changes: r.changes, done_by: r.done_by, createdAt: r.createdAt })),
      total: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
    });
  } catch (error) {
    return handleError(res, error, "activity log");
  }
};

// ---------- Party statement (the party's copy: payments only, no expenses, no margin) ----------
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const rupees = (n) => inr.format(Number(n) || 0);
const day = (d) => moment(d, DATE).format("DD MMM YYYY");
const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

async function statementData(req) {
  const appId = req.user.app_id;
  const party = await findParty(appId, req.params.id);
  const payments = (
    await LedgerEntry.findAll({ where: { app_id: appId, party_id: party.id, is_void: false, type: { [Op.in]: ["PAYMENT_IN", "REFUND"] } }, order: [["entry_date", "ASC"], ["id", "ASC"]] })
  ).map((e) => entryJson(e, party.name));
  const rows = runningLedger(party.deal_amount, payments);
  const figures = partyFigures({
    deal: party.deal_amount,
    paymentsIn: sumMoney(payments.filter((p) => p.type === "PAYMENT_IN").map((p) => p.amount)),
    refunds: sumMoney(payments.filter((p) => p.type === "REFUND").map((p) => p.amount)),
  });
  return { party, rows, figures };
}

const statementFileName = (party, ext) => `statement_${party.name.replace(/[^\w-]+/g, "_").slice(0, 60)}_${today()}.${ext}`;

function statementHtml({ party, rows, figures }) {
  const due = figures.advance > 0 ? ["Advance / Credit", rupees(figures.advance)] : ["Balance due", rupees(figures.balanceDue)];
  const body = rows.length
    ? rows
      .map(
        (r) => `<tr><td>${day(r.entry_date)}</td><td>${r.type === "REFUND" ? "Refund" : "Payment received"}</td>
            <td class="num">${r.type === "PAYMENT_IN" ? rupees(r.amount) : ""}</td><td class="num">${r.type === "REFUND" ? rupees(r.amount) : ""}</td>
            <td class="num">${r.advance > 0 ? `${rupees(r.advance)} advance` : rupees(r.balance_due)}</td></tr>`,
      )
      .join("")
    : `<tr><td colspan="5" class="empty">No payments yet.</td></tr>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Statement</title><style>
    body { font-family: Arial, Helvetica, sans-serif; color: #1f2937; font-size: 12px; }
    h1 { font-size: 20px; margin: 0 0 4px; } .muted { color: #6b7280; }
    .facts { display: flex; gap: 12px; margin: 18px 0; } .fact { flex: 1; border: 1px solid #e5e7eb; border-radius: 6px; padding: 10px; }
    .fact b { display: block; font-size: 15px; margin-top: 4px; } .due b { color: #b91c1c; } .paid b { color: #1d4ed8; }
    table { width: 100%; border-collapse: collapse; } th, td { border-bottom: 1px solid #e5e7eb; padding: 8px 6px; text-align: left; }
    th { background: #f3f4f6; font-size: 11px; text-transform: uppercase; } .num { text-align: right; white-space: nowrap; } .empty { text-align: center; color: #6b7280; }
  </style></head><body>
    <h1>Statement of account</h1>
    <div class="muted">Party: <b>${escapeHtml(party.name)}</b> · Generated on ${day(today())}</div>
    <div class="facts">
      <div class="fact">Deal amount<b>${rupees(figures.deal)}</b></div>
      <div class="fact paid">Received<b>${rupees(figures.received)}</b></div>
      <div class="fact due">${due[0]}<b>${due[1]}</b></div>
    </div>
    <table><thead><tr><th>Date</th><th>Particulars</th><th class="num">Received</th><th class="num">Refunded</th><th class="num">Balance due</th></tr></thead>
    <tbody>${body}</tbody></table>
  </body></html>`;
}

// GET /ledger/parties/:id/statement?format=pdf|xlsx
export const exportStatement = async (req, res) => {
  try {
    const format = oneOf(req.query.format || "pdf", ["pdf", "xlsx"], "Format");
    const data = await statementData(req);
    const { party, rows, figures } = data;

    if (format === "xlsx") {
      const sheet = XLSX.utils.aoa_to_sheet([
        ["Statement of account"],
        ["Party", party.name],
        ["Generated on", day(today())],
        [],
        ["Deal amount", figures.deal],
        ["Received", figures.received],
        [figures.advance > 0 ? "Advance / Credit" : "Balance due", figures.advance > 0 ? figures.advance : figures.balanceDue],
        [],
        ["Date", "Particulars", "Received", "Refunded", "Balance due"],
        ...rows.map((r) => [day(r.entry_date), r.type === "REFUND" ? "Refund" : "Payment received", r.type === "PAYMENT_IN" ? r.amount : "", r.type === "REFUND" ? r.amount : "", r.advance > 0 ? -r.advance : r.balance_due]),
      ]);
      sheet["!cols"] = [{ wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Statement");
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="${statementFileName(party, "xlsx")}"`);
      return res.send(XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
    }

    let pdf;
    try {
      pdf = await htmlToPdf(statementHtml(data));
    } catch (error) {
      console.error("Daily Ledger - PDF:", error);
      throw new LedgerError("The PDF could not be created on this server. Please use the Excel statement.", 503);
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${statementFileName(party, "pdf")}"`);
    return res.send(pdf);
  } catch (error) {
    return handleError(res, error, "statement");
  }
};