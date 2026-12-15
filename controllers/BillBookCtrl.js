// ================= Bill Book =================
// Categories, payment accounts and party search (BB2). Entries (BB3) and the dashboard (BB4) are added later.
// Access: admin (employees.master) or permission management -> "billbook". Every query is limited to req.user.app_id.
import fs from "fs";
import moment from "moment";
import { fn, col, literal, Op, UniqueConstraintError } from "sequelize";
import * as XLSX from "xlsx";
import { sequelize } from "../db.js";
import { BillAccount, BillCategory, BillEntry, BillEntryLog } from "../models/BillBookSchema.js";
import { Employee } from "../models/HrSchema.js";
import { Client } from "../models/MarketingSchema.js";
import { Vendor } from "../models/MgmtSchema.js";
import { Lead } from "../models/SalesSchema.js";
import {
  buildTrendKeys, deriveStatus, diffChanges, ensureDefaults, financialYearStart, nextEntryNo, previousPeriod, resolvePeriod, toMoney, today, trendUnit,
} from "../utils/billbook.js";
import { loadUserPermissions } from "../utils/dashboardAccess.js";

const ENTRY_TYPES = ["DEBIT", "CREDIT"];
const ACCOUNT_TYPES = ["CASH", "BANK", "UPI", "CARD", "OTHER"];
const STATUSES = ["Active", "Inactive"];
const PARTY_TYPES = ["CLIENT", "VENDOR", "EMPLOYEE"];
const COLOR = /^#[0-9a-fA-F]{6}$/;
const PARTY_LIMIT = 20;

// ---------- Errors ----------
class BillBookError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function handleError(res, error, context, duplicateMessage) {
  if (error instanceof BillBookError) return res.status(error.status).json({ success: false, message: error.message });
  if (error instanceof UniqueConstraintError && duplicateMessage) return res.status(409).json({ success: false, message: duplicateMessage });
  console.error(`Bill Book - ${context}:`, error);
  return res.status(500).json({ success: false, message: "Internal server error" });
}

// ---------- Access ----------
/** { isAdmin, canUse } for the logged-in user (same permission parsing as the other modules; MariaDB JSON strings included). */
export async function getBillBookAccess(req) {
  const { isMaster, has } = await loadUserPermissions(req.user);
  return { isAdmin: isMaster, canUse: isMaster || has("management", "billbook") };
}

export const requireBillBook = async (req, res, next) => {
  try {
    if (!req.user?.id || !req.user?.app_id) return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    req.billbook = await getBillBookAccess(req);
    if (!req.billbook.canUse) return res.status(403).json({ success: false, message: "You do not have access to Bill Book." });
    next();
  } catch (error) {
    handleError(res, error, "access check");
  }
};

export const requireBillBookAdmin = (req, res, next) => {
  if (!req.billbook?.isAdmin) return res.status(403).json({ success: false, message: "Only an administrator can do this." });
  next();
};

// GET /access -> whether the UI shows admin-only tabs and buttons
export const getAccess = (req, res) => res.status(200).json({ success: true, isAdmin: req.billbook.isAdmin });

// ---------- Validation ----------
const text = (value) => String(value ?? "").trim();

function requiredName(value) {
  const name = text(value).replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 100) throw new BillBookError("Name must be 1 to 100 characters long.");
  return name;
}

function oneOf(value, allowed, label) {
  if (!allowed.includes(value)) throw new BillBookError(`${label} must be one of: ${allowed.join(", ")}.`);
  return value;
}

function optionalColor(value) {
  const color = text(value);
  if (!color) return null;
  if (!COLOR.test(color)) throw new BillBookError("Color must be a hex value such as #4F46E5.");
  return color.toUpperCase();
}

function openingBalance(value) {
  if (value === undefined || value === null || value === "") return 0;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) throw new BillBookError("Opening balance must be 0 or more.");
  return toMoney(amount);
}

function optionalAccountNo(value) {
  const accountNo = text(value);
  if (accountNo.length > 50) throw new BillBookError("Account number can be at most 50 characters long.");
  return accountNo || null;
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new BillBookError("Invalid id.");
  return id;
}

// Number of non-deleted entries per category / account, in one grouped query: Map<id, count>
async function usageCounts(appId, column) {
  const rows = await BillEntry.findAll({
    where: { app_id: appId, [column]: { [Op.ne]: null } },
    attributes: [column, [fn("COUNT", col("id")), "usedCount"]],
    group: [column],
    raw: true,
  });
  return new Map(rows.map((row) => [row[column], Number(row.usedCount)]));
}

// Any entry, deleted ones included (paranoid: false), still pointing at this category / account
const isUsed = (appId, column, id) => BillEntry.count({ where: { app_id: appId, [column]: id }, paranoid: false }).then((n) => n > 0);

async function findOwned(Model, appId, id, label) {
  const row = await Model.findOne({ where: { id: parseId(id), app_id: appId } });
  if (!row) throw new BillBookError(`${label} not found.`, 404);
  return row;
}

// ---------- Categories ----------
const CATEGORY_DUPLICATE = "A category with this name already exists.";

// GET /categories?type=DEBIT|CREDIT&status=Active
export const getCategories = async (req, res) => {
  try {
    const appId = req.user.app_id;
    await ensureDefaults(appId, req.user.username);

    const where = { app_id: appId };
    if (req.query.type) where.type = oneOf(req.query.type, ENTRY_TYPES, "Type");
    if (req.query.status) where.status = oneOf(req.query.status, STATUSES, "Status");

    const [categories, counts] = await Promise.all([
      BillCategory.findAll({ where, order: [["type", "ASC"], ["name", "ASC"]], raw: true }),
      usageCounts(appId, "category_id"),
    ]);
    return res.status(200).json({ success: true, categories: categories.map((c) => ({ ...c, usedCount: counts.get(c.id) ?? 0 })) });
  } catch (error) {
    return handleError(res, error, "list categories");
  }
};

// POST /categories { name, type, color } (admin)
export const createCategory = async (req, res) => {
  try {
    const category = await BillCategory.create({
      app_id: req.user.app_id,
      name: requiredName(req.body.name),
      type: oneOf(req.body.type, ENTRY_TYPES, "Type"),
      color: optionalColor(req.body.color),
      status: "Active",
      created_by: req.user.username,
    });
    return res.status(201).json({ success: true, message: "Category created successfully.", category });
  } catch (error) {
    return handleError(res, error, "create category", CATEGORY_DUPLICATE);
  }
};

// PUT /categories/:id { name, type, color, status } (admin)
export const updateCategory = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const category = await findOwned(BillCategory, appId, req.params.id, "Category");
    const changes = {};
    if (req.body.name !== undefined) changes.name = requiredName(req.body.name);
    if (req.body.color !== undefined) changes.color = optionalColor(req.body.color);
    if (req.body.status !== undefined) changes.status = oneOf(req.body.status, STATUSES, "Status");
    if (req.body.type !== undefined && req.body.type !== category.type) {
      changes.type = oneOf(req.body.type, ENTRY_TYPES, "Type");
      if (await isUsed(appId, "category_id", category.id)) throw new BillBookError("The type of a category in use cannot be changed.");
    }
    await category.update(changes);
    return res.status(200).json({ success: true, message: "Category updated successfully.", category });
  } catch (error) {
    return handleError(res, error, "update category", CATEGORY_DUPLICATE);
  }
};

// DELETE /categories/:id (admin) — only when no entry has ever used it
export const deleteCategory = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const category = await findOwned(BillCategory, appId, req.params.id, "Category");
    if (await isUsed(appId, "category_id", category.id)) throw new BillBookError("This category is in use. Mark it inactive instead.");
    await category.destroy();
    return res.status(200).json({ success: true, message: "Category deleted successfully." });
  } catch (error) {
    return handleError(res, error, "delete category");
  }
};

// ---------- Accounts ----------
const ACCOUNT_DUPLICATE = "An account with this name already exists.";

// GET /accounts?status=Active
export const getAccounts = async (req, res) => {
  try {
    const appId = req.user.app_id;
    await ensureDefaults(appId, req.user.username);

    const where = { app_id: appId };
    if (req.query.status) where.status = oneOf(req.query.status, STATUSES, "Status");

    const [accounts, counts] = await Promise.all([
      BillAccount.findAll({ where, order: [["name", "ASC"]], raw: true }),
      usageCounts(appId, "account_id"),
    ]);
    return res.status(200).json({ success: true, accounts: accounts.map((a) => ({ ...a, usedCount: counts.get(a.id) ?? 0 })) });
  } catch (error) {
    return handleError(res, error, "list accounts");
  }
};

// POST /accounts { name, type, account_no, opening_balance } (admin)
export const createAccount = async (req, res) => {
  try {
    const account = await BillAccount.create({
      app_id: req.user.app_id,
      name: requiredName(req.body.name),
      type: oneOf(req.body.type || "CASH", ACCOUNT_TYPES, "Account type"),
      account_no: optionalAccountNo(req.body.account_no),
      opening_balance: openingBalance(req.body.opening_balance),
      status: "Active",
      created_by: req.user.username,
    });
    return res.status(201).json({ success: true, message: "Account created successfully.", account });
  } catch (error) {
    return handleError(res, error, "create account", ACCOUNT_DUPLICATE);
  }
};

// PUT /accounts/:id { name, type, account_no, opening_balance, status } (admin)
export const updateAccount = async (req, res) => {
  try {
    const account = await findOwned(BillAccount, req.user.app_id, req.params.id, "Account");
    const changes = {};
    if (req.body.name !== undefined) changes.name = requiredName(req.body.name);
    if (req.body.type !== undefined) changes.type = oneOf(req.body.type, ACCOUNT_TYPES, "Account type");
    if (req.body.account_no !== undefined) changes.account_no = optionalAccountNo(req.body.account_no);
    if (req.body.opening_balance !== undefined) changes.opening_balance = openingBalance(req.body.opening_balance);
    if (req.body.status !== undefined) changes.status = oneOf(req.body.status, STATUSES, "Status");
    await account.update(changes);
    return res.status(200).json({ success: true, message: "Account updated successfully.", account });
  } catch (error) {
    return handleError(res, error, "update account", ACCOUNT_DUPLICATE);
  }
};

// DELETE /accounts/:id (admin) — only when no entry has ever used it
export const deleteAccount = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const account = await findOwned(BillAccount, appId, req.params.id, "Account");
    if (await isUsed(appId, "account_id", account.id)) throw new BillBookError("This account is in use. Mark it inactive instead.");
    await account.destroy();
    return res.status(200).json({ success: true, message: "Account deleted successfully." });
  } catch (error) {
    return handleError(res, error, "delete account");
  }
};

// ---------- Parties ----------
// GET /parties?type=CLIENT|VENDOR|EMPLOYEE&q=text -> [{ id, name, phone }] (at most 20; q shorter than 2 characters -> [])
export const searchParties = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const type = oneOf(req.query.type, PARTY_TYPES, "Party type");
    const q = text(req.query.q);
    if (q.length < 2) return res.status(200).json({ success: true, parties: [] });
    const like = { [Op.like]: `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` }; // q is matched literally

    let parties;
    if (type === "CLIENT") {
      const rows = await Client.findAll({
        where: { app_id: appId, [Op.or]: [{ clientName: like }, { phoneNumber: like }] },
        attributes: ["id", "clientName", "phoneNumber"],
        order: [["clientName", "ASC"]],
        limit: PARTY_LIMIT,
        raw: true,
      });
      parties = rows.map((r) => ({ id: r.id, name: r.clientName, phone: r.phoneNumber ?? null }));
    } else if (type === "VENDOR") {
      const rows = await Vendor.findAll({
        where: { app_id: appId, vendorName: like },
        attributes: ["id", "vendorName", "phoneNumber"],
        order: [["vendorName", "ASC"]],
        limit: PARTY_LIMIT,
        raw: true,
      });
      parties = rows.map((r) => ({ id: r.id, name: r.vendorName, phone: r.phoneNumber ?? null }));
    } else {
      const rows = await Employee.findAll({
        where: { app_id: appId, name: like },
        attributes: ["id", "name", "phoneNumber"],
        order: [["name", "ASC"]],
        limit: PARTY_LIMIT,
        raw: true,
      });
      parties = rows.map((r) => ({ id: r.id, name: r.name, phone: r.phoneNumber ?? null }));
    }
    return res.status(200).json({ success: true, parties });
  } catch (error) {
    return handleError(res, error, "search parties");
  }
};

// =====================================================================
// Entries (BB3)
// =====================================================================
const DATE = "YYYY-MM-DD";
const PAYMENT_STATUSES = ["PAID", "PARTIAL", "UNPAID"];
const ENTRY_PARTY_TYPES = ["CLIENT", "VENDOR", "EMPLOYEE", "OTHER"];
const MONEY_FIELDS = ["amount", "tax_amount", "total_amount", "paid_amount"];
const ENTRY_INCLUDE = [
  { model: BillCategory, as: "category", attributes: ["id", "name", "type", "color"] },
  { model: BillAccount, as: "account", attributes: ["id", "name", "type"] },
];
const ENTRY_ORDER = [["entry_date", "DESC"], ["id", "DESC"]];
const PARTY_MODELS = { CLIENT: Client, VENDOR: Vendor, EMPLOYEE: Employee };
export const ATTACHMENT_ERROR = "Attachment must be a PDF or an image up to 5 MB.";

const todayStr = () => today().format(DATE);
const rupees = (value) => `Rs ${toMoney(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---------- Ownership ----------
/** Admins see every entry; everyone else only the entries they created. */
export const scopeWhere = (req, where = {}) => (req.billbook.isAdmin ? where : { ...where, created_by: req.user.username });

/** null when the user may change the entry, else the reason (403). */
export function canChange(req, entry) {
  if (req.billbook.isAdmin) return null;
  if (entry.created_by !== req.user.username) return "You can change only the entries you created.";
  if (String(entry.entry_date) < financialYearStart()) return "Entries from a closed financial year can only be changed by an administrator.";
  return null;
}

function assertCanChange(req, entry) {
  const reason = canChange(req, entry);
  if (reason) throw new BillBookError(reason, 403);
}

// ---------- Small parsers ----------
function periodOf(query) {
  try {
    return resolvePeriod(query);
  } catch (error) {
    throw new BillBookError(error.message, error.status || 400);
  }
}

function optionalId(value, label) {
  if (value === undefined || value === null || value === "") return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new BillBookError(`Select a valid ${label}.`);
  return id;
}

function dateOrNull(value, label) {
  const raw = text(value);
  if (!raw) return null;
  const date = moment(raw, DATE, true);
  if (!date.isValid()) throw new BillBookError(`${label} must be a valid date (YYYY-MM-DD).`);
  return date.format(DATE);
}

function moneyValue(value, label, { required = false } = {}) {
  const raw = text(value);
  if (!raw) {
    if (required) throw new BillBookError(`${label} is required.`);
    return 0;
  }
  const amount = Number(raw);
  if (!Number.isFinite(amount)) throw new BillBookError(`${label} must be a number.`);
  return toMoney(amount);
}

function optionalText(value, label, max) {
  const value_ = text(value);
  if (value_.length > max) throw new BillBookError(`${label} can be at most ${max} characters long.`);
  return value_ || null;
}

function paging(query) {
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
  const limit = Math.min(100, Math.max(10, Math.trunc(Number(query.limit)) || 25));
  return { page, limit, offset: (page - 1) * limit };
}

/** Entry as JSON with numbers for money and balance = total - paid */
function entryJson(entry) {
  const data = entry.toJSON ? entry.toJSON() : { ...entry };
  for (const field of MONEY_FIELDS) data[field] = toMoney(data[field]);
  data.balance = toMoney(data.total_amount - data.paid_amount);
  return data;
}

// Remove an uploaded file when the request fails (it was saved by multer before validation)
const discardUpload = (req) => req.file?.path && fs.promises.unlink(req.file.path).catch(() => {});

// ---------- Shared list filters ----------
/**
 * Filters shared by the list, totals and export.
 * Period from resolvePeriod(); overdue=1 / due_within=N are "as of today" and ignore the period.
 * -> { where, period }
 */
export function buildEntryWhere(req) {
  const q = req.query;
  const period = periodOf(q);
  const where = scopeWhere(req, { app_id: req.user.app_id });
  const now = todayStr();

  if (q.overdue === "1") {
    Object.assign(where, { due_date: { [Op.lt]: now }, payment_status: { [Op.ne]: "PAID" } });
  } else if (q.due_within) {
    const days = Number(q.due_within);
    if (!Number.isInteger(days) || days < 1 || days > 365) throw new BillBookError("due_within must be a number of days from 1 to 365.");
    const until = today().add(days, "days").format(DATE);
    Object.assign(where, { due_date: { [Op.between]: [now, until] }, payment_status: { [Op.ne]: "PAID" } });
  } else {
    where.entry_date = { [Op.between]: [period.from, period.to] };
  }

  if (q.type) where.type = oneOf(q.type, ENTRY_TYPES, "Type");
  if (q.category_id) where.category_id = optionalId(q.category_id, "category");
  if (q.account_id) where.account_id = optionalId(q.account_id, "account");
  if (q.payment_status) where.payment_status = oneOf(q.payment_status, PAYMENT_STATUSES, "Payment status");
  if (q.party_type) where.party_type = oneOf(q.party_type, ENTRY_PARTY_TYPES, "Party type");
  if (q.lead_id) where.lead_id = optionalId(q.lead_id, "lead");

  const search = text(q.q);
  if (search) {
    const like = { [Op.like]: `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%` };
    where[Op.or] = ["party_name", "bill_no", "entry_no", "reference_no", "description"].map((field) => ({ [field]: like }));
  }
  return { where, period };
}

/** { credit, debit, net, paid, unpaidBalance, count } for the same filters, in one grouped query */
async function entryTotals(where) {
  const rows = await BillEntry.findAll({
    where,
    attributes: ["type", [fn("SUM", col("total_amount")), "total"], [fn("SUM", col("paid_amount")), "paid"], [fn("COUNT", col("id")), "count"]],
    group: ["type"],
    raw: true,
  });
  const of = (type, key) => toMoney(rows.find((r) => r.type === type)?.[key]);
  const credit = of("CREDIT", "total");
  const debit = of("DEBIT", "total");
  const paid = toMoney(of("CREDIT", "paid") + of("DEBIT", "paid"));
  return {
    credit,
    debit,
    net: toMoney(credit - debit),
    paid,
    unpaidBalance: toMoney(credit + debit - paid),
    count: rows.reduce((n, r) => n + Number(r.count), 0),
  };
}

// ---------- Validation of an entry ----------
async function activeOwned(Model, appId, id, label, { keepInactiveId } = {}) {
  const row = await Model.findOne({ where: { id, app_id: appId } });
  if (!row) throw new BillBookError(`Select a valid ${label}.`);
  if (row.status !== "Active" && row.id !== keepInactiveId) throw new BillBookError(`The selected ${label} is inactive.`);
  return row;
}

/**
 * Validated entry columns from the request body (create) or body merged over the existing entry (update).
 * Never trusts total_amount / payment_status from the request.
 */
async function readEntry(req, existing = null) {
  const appId = req.user.app_id;
  const body = req.body ?? {};
  const pick = (field, column = field) => (body[field] !== undefined ? body[field] : existing?.[column]);

  const type = oneOf(pick("entry_type", "type"), ENTRY_TYPES, "Entry type");
  if (existing && type !== existing.type && toMoney(existing.paid_amount) > 0) {
    throw new BillBookError("The type of an entry with a payment cannot be changed.");
  }

  const entryDate = dateOrNull(pick("entry_date"), "Entry date");
  if (!entryDate) throw new BillBookError("Entry date is required.");

  const categoryId = optionalId(pick("category_id"), "category");
  if (!categoryId) throw new BillBookError("Select a category.");
  const category = await activeOwned(BillCategory, appId, categoryId, "category", { keepInactiveId: existing?.category_id });
  if (category.type !== type) throw new BillBookError(`Select a ${type === "DEBIT" ? "Debit" : "Credit"} category for a ${type === "DEBIT" ? "Debit" : "Credit"} entry.`);

  const amount = moneyValue(pick("amount"), "Amount", { required: true });
  if (amount <= 0) throw new BillBookError("Amount must be more than 0.");
  const taxAmount = moneyValue(pick("tax_amount"), "Tax amount");
  if (taxAmount < 0) throw new BillBookError("Tax amount cannot be negative.");
  const total = toMoney(amount + taxAmount);
  const paid = moneyValue(pick("paid_amount"), "Paid amount");
  if (paid < 0) throw new BillBookError("Paid amount cannot be negative.");
  if (paid > total) throw new BillBookError(`Paid amount cannot be more than the total of ${rupees(total)}.`);

  const accountId = optionalId(pick("account_id"), "account");
  if (paid > 0 && !accountId) throw new BillBookError("Select the account the payment was made from or received into.");
  if (accountId) await activeOwned(BillAccount, appId, accountId, "account", { keepInactiveId: existing?.account_id });

  const partyType = pick("party_type") ? oneOf(pick("party_type"), ENTRY_PARTY_TYPES, "Party type") : null;
  const partyName = text(pick("party_name")).replace(/\s+/g, " ");
  if (partyName.length < 1 || partyName.length > 150) throw new BillBookError("Party name must be 1 to 150 characters long.");
  let partyId = optionalId(pick("party_id"), "party");
  if (partyId) {
    if (!PARTY_MODELS[partyType]) throw new BillBookError("Choose a Client, Vendor or Employee party type to link a party.");
    const party = await PARTY_MODELS[partyType].findOne({ where: { id: partyId, app_id: appId }, attributes: ["id"] });
    if (!party) throw new BillBookError(`The selected ${partyType.toLowerCase()} was not found.`);
  } else partyId = null;

  const leadId = optionalId(pick("lead_id"), "lead");
  if (leadId && !(await Lead.findOne({ where: { id: leadId, app_id: appId }, attributes: ["id"] }))) throw new BillBookError("The selected lead was not found.");

  const status = deriveStatus(total, paid);
  const paymentDate = paid > 0 ? dateOrNull(pick("payment_date"), "Payment date") || entryDate : null;

  return {
    type,
    entry_date: entryDate,
    category_id: categoryId,
    account_id: accountId,
    party_type: partyType,
    party_id: partyId,
    party_name: partyName,
    lead_id: leadId,
    bill_no: optionalText(pick("bill_no"), "Bill number", 100),
    description: optionalText(pick("description"), "Description", 500),
    reference_no: optionalText(pick("reference_no"), "Reference number", 100),
    notes: optionalText(pick("notes"), "Notes", 2000),
    amount,
    tax_amount: taxAmount,
    total_amount: total,
    paid_amount: paid,
    payment_status: status,
    payment_date: paymentDate,
    due_date: status === "PAID" ? null : dateOrNull(pick("due_date"), "Due date"),
  };
}

const writeLog = (req, entryId, action, changes, transaction) =>
  BillEntryLog.create({ app_id: req.user.app_id, entry_id: entryId, action, changes: changes ?? null, done_by: req.user.username }, { transaction });

async function findEntry(req, id, options = {}) {
  const entry = await BillEntry.findOne({ where: scopeWhere(req, { id: parseId(id), app_id: req.user.app_id }), ...options });
  if (!entry) throw new BillBookError("Entry not found.", 404);
  return entry;
}

// ---------- Handlers ----------
// GET /entries?page=1&limit=25&period=month&month=YYYY-MM&type=&category_id=&account_id=&payment_status=&party_type=&lead_id=&overdue=1&due_within=7&q=
export const getEntries = async (req, res) => {
  try {
    const { where, period } = buildEntryWhere(req);
    const { page, limit, offset } = paging(req.query);
    const [{ rows, count }, totals] = await Promise.all([
      BillEntry.findAndCountAll({ where, include: ENTRY_INCLUDE, order: ENTRY_ORDER, limit, offset, distinct: true }),
      entryTotals(where),
    ]);
    return res.status(200).json({
      success: true,
      period,
      entries: rows.map(entryJson),
      total: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      totals,
    });
  } catch (error) {
    return handleError(res, error, "list entries");
  }
};

// GET /entries/:id -> with category, account and the change log (newest first)
export const getEntry = async (req, res) => {
  try {
    const entry = await findEntry(req, req.params.id, {
      include: [...ENTRY_INCLUDE, { model: BillEntryLog, as: "logs", required: false }],
      order: [[{ model: BillEntryLog, as: "logs" }, "createdAt", "DESC"], [{ model: BillEntryLog, as: "logs" }, "id", "DESC"]],
    });
    return res.status(200).json({ success: true, entry: entryJson(entry) });
  } catch (error) {
    return handleError(res, error, "read entry");
  }
};

// POST /entries (multipart; file field "attachment")
export const createEntry = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const fields = await readEntry(req);
    let entry;
    // The entry number is unique per app; retry if two entries are saved at the same moment
    for (let attempt = 1; ; attempt += 1) {
      try {
        entry = await sequelize.transaction(async (transaction) => {
          const entryNo = await nextEntryNo(appId, fields.type, fields.entry_date, transaction);
          const created = await BillEntry.create(
            { ...fields, app_id: appId, entry_no: entryNo, attachment: req.file?.filename ?? null, created_by: req.user.username, updated_by: req.user.username },
            { transaction },
          );
          await writeLog(req, created.id, "CREATE", null, transaction);
          return created;
        });
        break;
      } catch (error) {
        if (!(error instanceof UniqueConstraintError) || attempt >= 3) throw error;
      }
    }
    const saved = await BillEntry.findByPk(entry.id, { include: ENTRY_INCLUDE });
    return res.status(201).json({ success: true, message: "Entry saved successfully.", entry: entryJson(saved) });
  } catch (error) {
    await discardUpload(req);
    return handleError(res, error, "create entry");
  }
};

// PUT /entries/:id (multipart; a new "attachment" replaces the old one, which stays on disk)
export const updateEntry = async (req, res) => {
  try {
    const entry = await findEntry(req, req.params.id);
    assertCanChange(req, entry);
    const fields = await readEntry(req, entry);
    if (req.file) fields.attachment = req.file.filename;

    const changes = diffChanges(entry.toJSON(), fields);
    if (changes) {
      await sequelize.transaction(async (transaction) => {
        await entry.update({ ...fields, updated_by: req.user.username }, { transaction });
        await writeLog(req, entry.id, "UPDATE", changes, transaction);
      });
    }
    const saved = await BillEntry.findByPk(entry.id, { include: ENTRY_INCLUDE });
    return res.status(200).json({ success: true, message: "Entry updated successfully.", entry: entryJson(saved) });
  } catch (error) {
    await discardUpload(req);
    return handleError(res, error, "update entry");
  }
};

// POST /entries/:id/payment { amount, payment_date, account_id, reference_no }
export const recordPayment = async (req, res) => {
  try {
    const entry = await findEntry(req, req.params.id);
    assertCanChange(req, entry);
    const body = req.body ?? {};

    const amount = moneyValue(body.amount, "Payment amount", { required: true });
    if (amount <= 0) throw new BillBookError("Payment amount must be more than 0.");
    const balance = toMoney(entry.total_amount - entry.paid_amount);
    if (amount > balance) throw new BillBookError(`Payment cannot be more than the balance of ${rupees(balance)}.`);
    const accountId = optionalId(body.account_id, "account");
    if (!accountId) throw new BillBookError("Select the account the payment was made from or received into.");
    await activeOwned(BillAccount, req.user.app_id, accountId, "account");

    const paid = toMoney(toMoney(entry.paid_amount) + amount);
    const status = deriveStatus(entry.total_amount, paid);
    const fields = {
      paid_amount: paid,
      payment_status: status,
      account_id: accountId,
      payment_date: dateOrNull(body.payment_date, "Payment date") || todayStr(),
      reference_no: body.reference_no !== undefined ? optionalText(body.reference_no, "Reference number", 100) : entry.reference_no,
      ...(status === "PAID" ? { due_date: null } : {}),
    };
    const changes = diffChanges(entry.toJSON(), fields);
    await sequelize.transaction(async (transaction) => {
      await entry.update({ ...fields, updated_by: req.user.username }, { transaction });
      await writeLog(req, entry.id, "UPDATE", changes, transaction);
    });
    const saved = await BillEntry.findByPk(entry.id, { include: ENTRY_INCLUDE });
    return res.status(200).json({ success: true, message: "Payment recorded successfully.", entry: entryJson(saved) });
  } catch (error) {
    return handleError(res, error, "record payment");
  }
};

// DELETE /entries/:id (soft delete: the row stays for the audit trail and can be restored by an admin)
export const deleteEntry = async (req, res) => {
  try {
    const entry = await findEntry(req, req.params.id);
    assertCanChange(req, entry);
    await sequelize.transaction(async (transaction) => {
      await entry.update({ updated_by: req.user.username }, { transaction });
      await entry.destroy({ transaction });
      await writeLog(req, entry.id, "DELETE", null, transaction);
    });
    return res.status(200).json({ success: true, message: "Entry deleted successfully." });
  } catch (error) {
    return handleError(res, error, "delete entry");
  }
};

// POST /entries/:id/restore (admin)
export const restoreEntry = async (req, res) => {
  try {
    const entry = await BillEntry.findOne({ where: { id: parseId(req.params.id), app_id: req.user.app_id }, paranoid: false });
    if (!entry) throw new BillBookError("Entry not found.", 404);
    if (!entry.deletedAt) throw new BillBookError("This entry is not deleted.");
    await sequelize.transaction(async (transaction) => {
      await entry.restore({ transaction });
      await entry.update({ updated_by: req.user.username }, { transaction });
      await writeLog(req, entry.id, "RESTORE", null, transaction);
    });
    return res.status(200).json({ success: true, message: "Entry restored successfully." });
  } catch (error) {
    return handleError(res, error, "restore entry");
  }
};

// GET /entries/deleted?page=&period=... (admin) — soft-deleted entries whose entry date is in the period
export const getDeletedEntries = async (req, res) => {
  try {
    const period = periodOf(req.query);
    const { page, limit, offset } = paging(req.query);
    const { rows, count } = await BillEntry.findAndCountAll({
      where: { app_id: req.user.app_id, deletedAt: { [Op.ne]: null }, entry_date: { [Op.between]: [period.from, period.to] } },
      include: ENTRY_INCLUDE,
      order: [["deletedAt", "DESC"], ["id", "DESC"]],
      limit,
      offset,
      paranoid: false,
      distinct: true,
    });
    return res.status(200).json({ success: true, period, entries: rows.map(entryJson), total: count, totalPages: Math.ceil(count / limit), currentPage: page });
  } catch (error) {
    return handleError(res, error, "list deleted entries");
  }
};

// GET /export?...same filters as /entries -> billbook_<from>_<to>.xlsx (every matching entry, plus totals)
export const exportEntries = async (req, res) => {
  try {
    const { where, period } = buildEntryWhere(req);
    const [entries, totals] = await Promise.all([BillEntry.findAll({ where, include: ENTRY_INCLUDE, order: ENTRY_ORDER }), entryTotals(where)]);

    const date = (value) => (value ? moment(value, DATE).format("DD-MM-YYYY") : "");
    const label = (value) => (value ? value.charAt(0) + value.slice(1).toLowerCase() : "");
    const headers = [
      "Entry No", "Date", "Type", "Category", "Party Type", "Party", "Bill No", "Description", "Amount", "Tax", "Total", "Paid", "Balance",
      "Status", "Account", "Payment Date", "Due Date", "Reference No", "Created By",
    ];
    const rows = entries.map((row) => {
      const e = entryJson(row);
      return [
        e.entry_no, date(e.entry_date), label(e.type), e.category?.name ?? "", label(e.party_type), e.party_name ?? "", e.bill_no ?? "", e.description ?? "",
        e.amount, e.tax_amount, e.total_amount, e.paid_amount, e.balance,
        label(e.payment_status), e.account?.name ?? "", date(e.payment_date), date(e.due_date), e.reference_no ?? "", e.created_by ?? "",
      ];
    });
    const sum = (index) => toMoney(rows.reduce((total, row) => total + row[index], 0));
    const totalsRow = ["Total", "", "", "", "", "", "", `${rows.length} entries`, sum(8), sum(9), sum(10), sum(11), sum(12)];
    // Same figures as the totals on the Bill Book list
    const summary = [
      [],
      ["Total Credit", totals.credit],
      ["Total Debit", totals.debit],
      ["Net (Credit - Debit)", totals.net],
      ["Paid", totals.paid],
      ["Unpaid Balance", totals.unpaidBalance],
      ["Entries", totals.count],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows, totalsRow, ...summary]);
    worksheet["!cols"] = headers.map((header, index) => {
      const longest = rows.reduce((max, row) => Math.max(max, String(row[index] ?? "").length), header.length);
      return { wch: Math.min(Math.max(longest + 2, 10), 50) };
    });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Bill Book");

    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
    const fileName = `billbook_${period.from}_${period.to}.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    return res.send(buffer);
  } catch (error) {
    return handleError(res, error, "export entries");
  }
};

// =====================================================================
// Dashboard (BB4)
// =====================================================================
const DASHBOARD_ROWS = 10;
const UPCOMING_DAYS = 7;
const BALANCE = literal("total_amount - paid_amount");

/** SUM(total_amount), SUM(paid_amount), COUNT per entry type for entry dates in [from, to] */
async function sumsByType(base, { from, to }) {
  const rows = await BillEntry.findAll({
    where: { ...base, entry_date: { [Op.between]: [from, to] } },
    attributes: ["type", [fn("SUM", col("total_amount")), "total"], [fn("SUM", col("paid_amount")), "paid"], [fn("COUNT", col("id")), "count"]],
    group: ["type"],
    raw: true,
  });
  const of = (type) => rows.find((r) => r.type === type) ?? {};
  const pick = (type) => ({ total: toMoney(of(type).total), paid: toMoney(of(type).paid), count: Number(of(type).count) || 0 });
  return { CREDIT: pick("CREDIT"), DEBIT: pick("DEBIT") };
}

/** { amount: SUM(total_amount - paid_amount), count } of unpaid / partly paid entries */
async function openBalance(where) {
  const [row] = await BillEntry.findAll({ where, attributes: [[fn("SUM", BALANCE), "amount"], [fn("COUNT", col("id")), "count"]], raw: true });
  return { amount: toMoney(row?.amount), count: Number(row?.count) || 0 };
}

/** Credit / debit per day or month, every point of the period filled (0 when there is no entry) */
async function buildTrend(base, period) {
  const unit = trendUnit(period);
  const bucket = fn("DATE_FORMAT", col("entry_date"), unit === "month" ? "%Y-%m" : "%Y-%m-%d");
  const rows = await BillEntry.findAll({
    where: { ...base, entry_date: { [Op.between]: [period.from, period.to] } },
    attributes: [[bucket, "bucket"], "type", [fn("SUM", col("total_amount")), "total"]],
    group: ["bucket", "type"],
    raw: true,
  });
  const totals = new Map(rows.map((r) => [`${r.bucket}|${r.type}`, toMoney(r.total)]));
  return {
    unit,
    points: buildTrendKeys(period, unit).map(({ key, label }) => ({ key, label, credit: totals.get(`${key}|CREDIT`) ?? 0, debit: totals.get(`${key}|DEBIT`) ?? 0 })),
  };
}

/** Totals per category in the period, split into debit / credit, largest first */
async function buildByCategory(base, period, appId) {
  const rows = await BillEntry.findAll({
    where: { ...base, entry_date: { [Op.between]: [period.from, period.to] } },
    attributes: ["category_id", "type", [fn("SUM", col("total_amount")), "total"], [fn("COUNT", col("id")), "count"]],
    group: ["category_id", "type"],
    raw: true,
  });
  const ids = [...new Set(rows.map((r) => r.category_id))];
  const categories = ids.length ? await BillCategory.findAll({ where: { app_id: appId, id: ids }, attributes: ["id", "name", "color"], raw: true }) : [];
  const byId = new Map(categories.map((c) => [c.id, c]));
  const list = (type) =>
    rows
      .filter((r) => r.type === type)
      .map((r) => ({ id: r.category_id, name: byId.get(r.category_id)?.name ?? "Unknown", color: byId.get(r.category_id)?.color ?? null, total: toMoney(r.total), count: Number(r.count) }))
      .sort((a, b) => b.total - a.total);
  return { debit: list("DEBIT"), credit: list("CREDIT") };
}

/** Admin only: opening balance + money received - money paid, all dates, Active accounts */
async function buildAccountBalances(appId) {
  const [accounts, rows] = await Promise.all([
    BillAccount.findAll({ where: { app_id: appId, status: "Active" }, attributes: ["id", "name", "type", "opening_balance"], order: [["name", "ASC"]], raw: true }),
    BillEntry.findAll({
      where: { app_id: appId, account_id: { [Op.ne]: null } },
      attributes: ["account_id", "type", [fn("SUM", col("paid_amount")), "paid"]],
      group: ["account_id", "type"],
      raw: true,
    }),
  ]);
  const paid = (id, type) => toMoney(rows.find((r) => r.account_id === id && r.type === type)?.paid);
  return accounts.map((a) => ({ id: a.id, name: a.name, type: a.type, balance: toMoney(toMoney(a.opening_balance) + paid(a.id, "CREDIT") - paid(a.id, "DEBIT")) }));
}

/** Up to 10 rows of unpaid debit entries, soonest due first */
async function dueRows(where, now) {
  const rows = await BillEntry.findAll({
    where,
    include: [{ model: BillCategory, as: "category", attributes: ["name"] }],
    attributes: ["id", "entry_no", "party_name", "due_date", "total_amount", "paid_amount"],
    order: [["due_date", "ASC"], ["id", "ASC"]],
    limit: DASHBOARD_ROWS,
  });
  return rows.map((e) => {
    const total = toMoney(e.total_amount);
    const paidSoFar = toMoney(e.paid_amount);
    return {
      id: e.id,
      entry_no: e.entry_no,
      party_name: e.party_name,
      category: e.category?.name ?? null,
      due_date: e.due_date,
      total_amount: total,
      paid_amount: paidSoFar,
      balance: toMoney(total - paidSoFar),
      days_overdue: Math.max(0, moment(now, DATE).diff(moment(e.due_date, DATE), "days")),
    };
  });
}

// GET /dashboard?period=month&month=YYYY-MM | period=year&year=YYYY | period=custom&from=&to=  (no params = current month)
export const getDashboard = async (req, res) => {
  try {
    const appId = req.user.app_id;
    const period = periodOf(req.query);
    const previous = previousPeriod(period);
    const base = scopeWhere(req, { app_id: appId });
    const now = todayStr();
    const soon = today().add(UPCOMING_DAYS, "days").format(DATE);
    const notPaid = { payment_status: { [Op.ne]: "PAID" } };
    const upcomingWhere = { ...base, ...notPaid, type: "DEBIT", due_date: { [Op.between]: [now, soon] } };
    const overdueWhere = { ...base, ...notPaid, type: "DEBIT", due_date: { [Op.lt]: now } };

    const [current, prev, upcomingPayments, duePayments, pendingReceivables, trend, byCategory, accounts, upcoming, overdue] = await Promise.all([
      sumsByType(base, period),
      sumsByType(base, previous),
      openBalance(upcomingWhere),
      openBalance(overdueWhere),
      openBalance({ ...base, ...notPaid, type: "CREDIT" }),
      buildTrend(base, period),
      buildByCategory(base, period, appId),
      req.billbook.isAdmin ? buildAccountBalances(appId) : [], // company totals: admins only
      dueRows(upcomingWhere, now),
      dueRows(overdueWhere, now),
    ]);

    return res.status(200).json({
      success: true,
      period,
      cards: {
        totalCredit: { amount: current.CREDIT.total, count: current.CREDIT.count, prev: prev.CREDIT.total },
        totalDebit: { amount: current.DEBIT.total, count: current.DEBIT.count, prev: prev.DEBIT.total },
        net: { amount: toMoney(current.CREDIT.total - current.DEBIT.total), prev: toMoney(prev.CREDIT.total - prev.DEBIT.total) },
        received: { amount: current.CREDIT.paid, prev: prev.CREDIT.paid },
        paid: { amount: current.DEBIT.paid, prev: prev.DEBIT.paid },
        upcomingPayments,
        duePayments,
        pendingReceivables,
      },
      trend,
      byCategory,
      accounts,
      upcoming: upcoming.map(({ days_overdue: _skip, ...row }) => row),
      overdue,
    });
  } catch (error) {
    return handleError(res, error, "dashboard");
  }
};
