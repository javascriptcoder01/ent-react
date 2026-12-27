// Place in: backend utils/stock.js
// Stock module helpers: allowed values, validation, access rules and response shaping.
import { Employee } from "../models/HrSchema.js";
import { sequelize } from "../db.js";

/* ---------- Allowed values (the frontend dropdowns use the same lists) ---------- */
export const INVENTORY_CATEGORIES = ["Oil Seal", "V-Belt"];
export const PARTY_CATEGORIES = ["Oil Seal", "V-Belt", "Consumables"];
export const UNITS = ["Piece", "Set", "Packet", "Box"];
export const MATERIALS = ["NBR", "Viton", "Silicon"];
export const PAYMENT_TERMS = ["Advance", "On Delivery", "15 Days Credit", "30 Days Credit", "45 Days Credit"];
export const PARTY_STATUSES = ["Active", "Inactive"];

const GST_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PHONE_PATTERN = /^[0-9+ -]{7,15}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---------- Small helpers ---------- */
export const text = (value) => {
    if (value === null || value === undefined) return "";
    return String(value).trim().replace(/\s+/g, " ");
};

const blank = (value) => value === null || value === undefined || String(value).trim() === "";
const wholeNumber = (value) => (blank(value) ? NaN : Number(value));
const fail = (message) => ({ error: message });

/* ---------- Access ---------- */
// Menu permissions are saved per user as { module: [items] } (userpermissions table).
// The model is found by its table name, so this file does not depend on the model's variable name.
let permissionModel = null;
const findPermissionModel = () => {
    if (permissionModel) return permissionModel;
    permissionModel =
        Object.values(sequelize.models).find((m) => String(m.getTableName()).toLowerCase() === "userpermissions") ?? null;
    if (!permissionModel) console.warn("Stock: userpermissions model not found. Only admins can use the Stock module.");
    return permissionModel;
};

const parsePermissions = (value) => {
    let out = value;
    for (let i = 0; i < 2 && typeof out === "string"; i += 1) {
        try { out = JSON.parse(out); } catch { return {}; }
    }
    return out && typeof out === "object" && !Array.isArray(out) ? out : {};
};

const loadPermissions = async (req) => {
    try {
        const Model = findPermissionModel();
        if (!Model) return {};
        const attrs = Model.rawAttributes;
        const where = {};
        if (attrs.app_id) where.app_id = req.user.app_id;

        const idKey = ["employee_id", "employeeId", "emp_id", "user_id", "userId"].find((k) => attrs[k]);
        const nameKey = ["username", "user_name", "userName"].find((k) => attrs[k]);
        if (idKey) where[idKey] = req.user.id;
        else if (nameKey) where[nameKey] = req.user.username;
        else return {};

        const row = await Model.findOne({ where, raw: true });
        return parsePermissions(row?.permissions);
    } catch (error) {
        console.error("Stock: could not load permissions:", error.message);
        return {};
    }
};

// Admin = Employee.master (same rule as the other modules) or Admin > Dashboard permission (same as the frontend)
export async function getAccess(req) {
    const employee = await Employee.findOne({
        where: { id: req.user.id, app_id: req.user.app_id },
        attributes: ["master"],
    });
    const permissions = await loadPermissions(req);
    const has = (module, item) => Array.isArray(permissions[module]) && permissions[module].includes(item);
    return { isAdmin: Boolean(employee?.master) || has("admin", "dashboard"), has };
}

// Who can open the list. Orders pages need the item / party lists for their dropdowns.
const READ_ACCESS = {
    inventory: [["stock", "inventory"], ["orders", "supplier-orders"], ["orders", "manufacturer-orders"], ["orders", "client-orders"]],
    suppliers: [["stock", "suppliers"], ["orders", "supplier-orders"]],
    manufacturers: [["stock", "manufacturers"], ["orders", "manufacturer-orders"]],
};
export const canManage = (access, key) => access.isAdmin || access.has("stock", key);
export const canRead = (access, key) => canManage(access, key) || READ_ACCESS[key].some(([m, i]) => access.has(m, i));
export const canViewLogs = (access) => access.isAdmin || access.has("orders", "activity-logs");

/* ---------- Validation: each returns { data } or { error } ---------- */
export function validateInventory(body, { isAdmin, existing }) {
    const name = text(body.name);
    const sku = text(body.sku);
    const category = text(body.category);
    const size = text(body.size);
    const spec = text(body.spec);
    const unit = text(body.unit);
    const rack = text(body.rack);
    const qty = wholeNumber(body.qty);
    const reorder = wholeNumber(body.reorder);

    if (!name) return fail("Item name is required.");
    if (name.length > 150) return fail("Item name can have at most 150 characters.");
    if (!sku) return fail("Item Code is required.");
    if (sku.length > 60) return fail("Item Code can have at most 60 characters.");
    if (!INVENTORY_CATEGORIES.includes(category)) return fail("Select a valid category.");
    if (!size) return fail("Size is required.");
    if (size.length > 100) return fail("Size can have at most 100 characters.");
    if (spec && !MATERIALS.includes(spec)) return fail("Select a valid material.");
    if (!UNITS.includes(unit)) return fail("Select a valid unit.");
    if (!Number.isInteger(qty) || qty < 0) return fail("Quantity must be a whole number, 0 or more.");
    if (!Number.isInteger(reorder) || reorder < 0) return fail("Low stock alert must be a whole number, 0 or more.");
    if (rack.length > 50) return fail("Rack / Location can have at most 50 characters.");

    const data = { name, sku, category, size, spec: spec || null, unit, qty, reorder, rack: rack || null };

    // Only Admin sets or changes the price. For others it stays as it was (0 for a new item).
    if (isAdmin) {
        const price = blank(body.price) ? NaN : Number(body.price);
        if (!Number.isFinite(price) || price < 0) return fail("Price must be 0 or more.");
        data.price = Math.round(price * 100) / 100;
    } else if (!existing) {
        data.price = 0;
    }
    return { data };
}

// kind: "supplier" | "manufacturer"
export function validateParty(body, kind) {
    const noun = kind === "manufacturer" ? "Manufacturer" : "Supplier";
    const name = text(body.name);
    const contactPerson = text(body.contactPerson);
    const contact = text(body.contact);
    const email = text(body.email);
    const address = text(body.address);
    const gst = text(body.gst).toUpperCase();
    const category = text(body.category);
    const paymentTerms = text(body.paymentTerms);
    const status = text(body.status);
    const leadDays = blank(body.leadDays) ? null : wholeNumber(body.leadDays);
    const moq = blank(body.moq) ? null : wholeNumber(body.moq);

    if (!name) return fail(`${noun} name is required.`);
    if (name.length > 150) return fail(`${noun} name can have at most 150 characters.`);
    if (contactPerson.length > 100) return fail("Contact person can have at most 100 characters.");
    if (!PHONE_PATTERN.test(contact)) return fail("Enter a valid contact number (7 to 15 digits).");
    if (!EMAIL_PATTERN.test(email) || email.length > 150) return fail("Enter a valid email address.");
    if (!address) return fail("Address is required.");
    if (address.length > 255) return fail("Address can have at most 255 characters.");
    if (gst && !GST_PATTERN.test(gst)) return fail("Enter a valid 15-character GSTIN.");
    if (!PARTY_CATEGORIES.includes(category)) return fail("Select a valid product.");
    if (leadDays !== null && (!Number.isInteger(leadDays) || leadDays < 0)) return fail("Lead time must be a whole number of days, 0 or more.");
    if (paymentTerms && !PAYMENT_TERMS.includes(paymentTerms)) return fail("Select valid payment terms.");
    if (!PARTY_STATUSES.includes(status)) return fail("Select a valid status.");

    const data = {
        name,
        contactPerson: contactPerson || null,
        contact,
        email,
        address,
        gst: gst || null,
        category,
        leadDays,
        paymentTerms: paymentTerms || null,
        status,
    };
    if (kind === "manufacturer") {
        if (moq !== null && (!Number.isInteger(moq) || moq < 1)) return fail("Minimum order quantity must be a whole number, 1 or more.");
        data.moq = moq;
    }
    return { data };
}

/* ---------- Response shaping (field names are the same as the frontend form fields) ---------- */
export function toInventory(row, isAdmin) {
    const r = row.get({ plain: true });
    const out = {
        id: r.id,
        sku: r.sku,
        name: r.name,
        category: r.category,
        size: r.size,
        spec: r.spec ?? "",
        unit: r.unit,
        qty: Number(r.qty),
        reorder: Number(r.reorder),
        rack: r.rack ?? "",
        createdBy: r.createdBy,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
    };
    if (isAdmin) out.price = Number(r.price); // price never leaves the server for other users
    return out;
}

export function toParty(row) {
    const r = row.get({ plain: true });
    const out = {
        id: r.id,
        name: r.name,
        contactPerson: r.contactPerson ?? "",
        contact: r.contact,
        email: r.email,
        address: r.address,
        gst: r.gst ?? "",
        category: r.category,
        leadDays: r.leadDays,
        paymentTerms: r.paymentTerms ?? "",
        status: r.status,
        createdBy: r.createdBy,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
    };
    if ("moq" in r) out.moq = r.moq;
    return out;
}

export const toLog = (row) => {
    const r = row.get({ plain: true });
    return { id: r.id, at: r.createdAt, user: r.doneBy, module: r.module, action: r.action, recordId: r.recordId, details: r.details };
};

/* ---------- Activity log text ---------- */
const same = (a, b) => {
    if (String(a ?? "") === String(b ?? "")) return true;
    return !blank(a) && !blank(b) && Number.isFinite(Number(a)) && Number.isFinite(Number(b)) && Number(a) === Number(b);
};

// "qty: 120 → 150, rack: A-01 → A-02". The price value is never written to the log.
export function describeChanges(before, data) {
    return Object.keys(data)
        .filter((k) => !same(before[k], data[k]))
        .map((k) => (k === "price" ? "price updated" : `${k}: ${before[k] ?? "-"} → ${data[k] ?? "-"}`))
        .join(", ");
}










// import { Employee } from "../models/HrSchema.js";
// import { sequelize } from "../db.js";

// /* ---------- Allowed values (the frontend dropdowns use the same lists) ---------- */
// export const INVENTORY_CATEGORIES = ["Oil Seal", "V-Belt"];
// export const PARTY_CATEGORIES = ["Oil Seal", "V-Belt", "Consumables"];
// export const UNITS = ["Piece", "Set", "Packet", "Box"];
// export const MATERIALS = ["NBR", "Viton", "Silicon"];
// export const PAYMENT_TERMS = ["Advance", "On Delivery", "15 Days Credit", "30 Days Credit", "45 Days Credit"];
// export const PARTY_STATUSES = ["Active", "Inactive"];

// const GST_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
// const PHONE_PATTERN = /^[0-9+ -]{7,15}$/;
// const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// /* ---------- Small helpers ---------- */
// export const text = (value) => {
//     if (value === null || value === undefined) return "";
//     return String(value).trim().replace(/\s+/g, " ");
// };

// const blank = (value) => value === null || value === undefined || String(value).trim() === "";
// const wholeNumber = (value) => (blank(value) ? NaN : Number(value));
// const fail = (message) => ({ error: message });

// /* ---------- Access ---------- */
// // Menu permissions are saved per user as { module: [items] } (userpermissions table).
// let permissionModel = null;
// const findPermissionModel = () => {
//     if (permissionModel) return permissionModel;
//     permissionModel =
//         Object.values(sequelize.models).find((m) => String(m.getTableName()).toLowerCase() === "userpermissions") ?? null;
//     if (!permissionModel) console.warn("Stock: userpermissions model not found. Only admins can use the Stock module.");
//     return permissionModel;
// };

// const parsePermissions = (value) => {
//     let out = value;
//     for (let i = 0; i < 2 && typeof out === "string"; i += 1) {
//         try { out = JSON.parse(out); } catch { return {}; }
//     }
//     return out && typeof out === "object" && !Array.isArray(out) ? out : {};
// };

// const loadPermissions = async (req) => {
//     try {
//         const Model = findPermissionModel();
//         if (!Model) return {};
//         const attrs = Model.rawAttributes;
//         const where = {};
//         if (attrs.app_id) where.app_id = req.user.app_id;

//         const idKey = ["employee_id", "employeeId", "emp_id", "user_id", "userId"].find((k) => attrs[k]);
//         const nameKey = ["username", "user_name", "userName"].find((k) => attrs[k]);
//         if (idKey) where[idKey] = req.user.id;
//         else if (nameKey) where[nameKey] = req.user.username;
//         else return {};

//         const row = await Model.findOne({ where, raw: true });
//         return parsePermissions(row?.permissions);
//     } catch (error) {
//         console.error("Stock: could not load permissions:", error.message);
//         return {};
//     }
// };

// // Admin = Employee.master (same rule as the other modules) or Admin > Dashboard permission (same as the frontend)
// export async function getAccess(req) {
//     const employee = await Employee.findOne({
//         where: { id: req.user.id, app_id: req.user.app_id },
//         attributes: ["master"],
//     });
//     const permissions = await loadPermissions(req);
//     const has = (module, item) => Array.isArray(permissions[module]) && permissions[module].includes(item);
//     return { isAdmin: Boolean(employee?.master) || has("admin", "dashboard"), has };
// }

// // Who can open the list. Orders pages need the item / party lists for their dropdowns.
// const READ_ACCESS = {
//     inventory: [["stock", "inventory"], ["orders", "supplier-orders"], ["orders", "manufacturer-orders"], ["orders", "client-orders"]],
//     suppliers: [["stock", "suppliers"], ["orders", "supplier-orders"]],
//     manufacturers: [["stock", "manufacturers"], ["orders", "manufacturer-orders"]],
// };
// export const canManage = (access, key) => access.isAdmin || access.has("stock", key);
// export const canRead = (access, key) => canManage(access, key) || READ_ACCESS[key].some(([m, i]) => access.has(m, i));
// export const canViewLogs = (access) => access.isAdmin || access.has("orders", "activity-logs");

// /* ---------- Validation: each returns { data } or { error } ---------- */
// export function validateInventory(body, { isAdmin, existing }) {
//     const name = text(body.name);
//     const sku = text(body.sku);
//     const category = text(body.category);
//     const size = text(body.size);
//     const spec = text(body.spec);
//     const unit = text(body.unit);
//     const rack = text(body.rack);
//     const qty = wholeNumber(body.qty);
//     const reorder = wholeNumber(body.reorder);

//     if (!name) return fail("Item name is required.");
//     if (name.length > 150) return fail("Item name can have at most 150 characters.");
//     if (!sku) return fail("Item Code is required.");
//     if (sku.length > 60) return fail("Item Code can have at most 60 characters.");
//     if (!INVENTORY_CATEGORIES.includes(category)) return fail("Select a valid category.");
//     if (!size) return fail("Size is required.");
//     if (size.length > 100) return fail("Size can have at most 100 characters.");
//     if (spec && !MATERIALS.includes(spec)) return fail("Select a valid material.");
//     if (!UNITS.includes(unit)) return fail("Select a valid unit.");
//     if (!Number.isInteger(qty) || qty < 0) return fail("Quantity must be a whole number, 0 or more.");
//     if (!Number.isInteger(reorder) || reorder < 0) return fail("Low stock alert must be a whole number, 0 or more.");
//     if (rack.length > 50) return fail("Rack / Location can have at most 50 characters.");

//     const data = { name, sku, category, size, spec: spec || null, unit, qty, reorder, rack: rack || null };

//     // Only Admin sets or changes the price. For others it stays as it was (0 for a new item).
//     if (isAdmin) {
//         const price = blank(body.price) ? NaN : Number(body.price);
//         if (!Number.isFinite(price) || price < 0) return fail("Price must be 0 or more.");
//         data.price = Math.round(price * 100) / 100;
//     } else if (!existing) {
//         data.price = 0;
//     }
//     return { data };
// }

// // kind: "supplier" | "manufacturer"
// export function validateParty(body, kind) {
//     const noun = kind === "manufacturer" ? "Manufacturer" : "Supplier";
//     const name = text(body.name);
//     const contactPerson = text(body.contactPerson);
//     const contact = text(body.contact);
//     const email = text(body.email);
//     const address = text(body.address);
//     const gst = text(body.gst).toUpperCase();
//     const category = text(body.category);
//     const paymentTerms = text(body.paymentTerms);
//     const status = text(body.status);
//     const leadDays = blank(body.leadDays) ? null : wholeNumber(body.leadDays);
//     const moq = blank(body.moq) ? null : wholeNumber(body.moq);

//     if (!name) return fail(`${noun} name is required.`);
//     if (name.length > 150) return fail(`${noun} name can have at most 150 characters.`);
//     if (contactPerson.length > 100) return fail("Contact person can have at most 100 characters.");
//     if (!PHONE_PATTERN.test(contact)) return fail("Enter a valid contact number (7 to 15 digits).");
//     if (!EMAIL_PATTERN.test(email) || email.length > 150) return fail("Enter a valid email address.");
//     if (!address) return fail("Address is required.");
//     if (address.length > 255) return fail("Address can have at most 255 characters.");
//     if (gst && !GST_PATTERN.test(gst)) return fail("Enter a valid 15-character GSTIN.");
//     if (!PARTY_CATEGORIES.includes(category)) return fail("Select a valid product.");
//     if (leadDays !== null && (!Number.isInteger(leadDays) || leadDays < 0)) return fail("Lead time must be a whole number of days, 0 or more.");
//     if (paymentTerms && !PAYMENT_TERMS.includes(paymentTerms)) return fail("Select valid payment terms.");
//     if (!PARTY_STATUSES.includes(status)) return fail("Select a valid status.");

//     const data = {
//         name,
//         contactPerson: contactPerson || null,
//         contact,
//         email,
//         address,
//         gst: gst || null,
//         category,
//         leadDays,
//         paymentTerms: paymentTerms || null,
//         status,
//     };
//     if (kind === "manufacturer") {
//         if (moq !== null && (!Number.isInteger(moq) || moq < 1)) return fail("Minimum order quantity must be a whole number, 1 or more.");
//         data.moq = moq;
//     }
//     return { data };
// }

// /* ---------- Response shaping (field names are the same as the frontend form fields) ---------- */
// export function toInventory(row, isAdmin) {
//     const r = row.get({ plain: true });
//     const out = {
//         id: r.id,
//         sku: r.sku,
//         name: r.name,
//         category: r.category,
//         size: r.size,
//         spec: r.spec ?? "",
//         unit: r.unit,
//         qty: Number(r.qty),
//         reorder: Number(r.reorder),
//         rack: r.rack ?? "",
//         createdBy: r.createdBy,
//         createdAt: r.createdAt,
//         updatedAt: r.updatedAt,
//     };
//     if (isAdmin) out.price = Number(r.price); // price never leaves the server for other users
//     return out;
// }

// export function toParty(row) {
//     const r = row.get({ plain: true });
//     const out = {
//         id: r.id,
//         name: r.name,
//         contactPerson: r.contactPerson ?? "",
//         contact: r.contact,
//         email: r.email,
//         address: r.address,
//         gst: r.gst ?? "",
//         category: r.category,
//         leadDays: r.leadDays,
//         paymentTerms: r.paymentTerms ?? "",
//         status: r.status,
//         createdBy: r.createdBy,
//         createdAt: r.createdAt,
//         updatedAt: r.updatedAt,
//     };
//     if ("moq" in r) out.moq = r.moq;
//     return out;
// }

// export const toLog = (row) => {
//     const r = row.get({ plain: true });
//     return { id: r.id, at: r.createdAt, user: r.doneBy, module: r.module, action: r.action, recordId: r.recordId, details: r.details };
// };

// /* ---------- Activity log text ---------- */
// const same = (a, b) => {
//     if (String(a ?? "") === String(b ?? "")) return true;
//     return !blank(a) && !blank(b) && Number.isFinite(Number(a)) && Number.isFinite(Number(b)) && Number(a) === Number(b);
// };

// // "qty: 120 → 150, rack: A-01 → A-02". The price value is never written to the log.
// export function describeChanges(before, data) {
//     return Object.keys(data)
//         .filter((k) => !same(before[k], data[k]))
//         .map((k) => (k === "price" ? "price updated" : `${k}: ${before[k] ?? "-"} → ${data[k] ?? "-"}`))
//         .join(", ");
// }


//    // Orders (Supplier / Manufacturer / Client)

// export const OPEN_PURCHASE = ["Ordered", "Partially Received"];
// export const OPEN_CLIENT = ["Open", "Partially Delivered"];
// export const LEAD_SOURCES = ["IndiaMART", "Just Dial", "Website", "Reference"];

// // Menu permission (Orders module) for each kind of order
// export const ORDER_ACCESS = { supplier: "supplier-orders", manufacturer: "manufacturer-orders", client: "client-orders" };
// export const canManageOrders = (access, type) => access.isAdmin || access.has("orders", ORDER_ACCESS[type]);

// // Thrown inside a transaction to stop it and answer with this status
// export class HttpError extends Error {
//     constructor(status, message) {
//         super(message);
//         this.status = status;
//     }
// }

// /* ---------- Dates (India time, like the screens) ---------- */
// const TIME_ZONE = "Asia/Kolkata";
// export const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE }); // YYYY-MM-DD
// export const dayIST = (value) => (value ? new Date(value).toLocaleDateString("en-CA", { timeZone: TIME_ZONE }) : "");
// const isDate = (value) =>
//     /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

// const positiveWhole = (value) => {
//     const n = wholeNumber(value);
//     return Number.isInteger(n) && n > 0 ? n : null;
// };

// /* ---------- Validation ---------- */
// export function validatePurchaseCreate(body, noun) {
//     const partyId = positiveWhole(body.partyId);
//     const productId = positiveWhole(body.productId);
//     const qty = positiveWhole(body.qty);
//     const expectedDate = text(body.expectedDate);
//     const notes = String(body.notes ?? "").trim();

//     if (!partyId || !productId) return fail(`Select a ${noun.toLowerCase()} and an item.`);
//     if (!qty) return fail("Quantity must be a whole number, more than 0.");
//     if (expectedDate && !isDate(expectedDate)) return fail("Enter a valid Required By date.");
//     if (notes.length > 1000) return fail("Notes can have at most 1000 characters.");
//     return { data: { partyId, productId, qty, expectedDate: expectedDate || null, notes: notes || null } };
// }

// // Admin edit: the same fields plus the rate
// export function validatePurchaseUpdate(body, noun) {
//     const base = validatePurchaseCreate(body, noun);
//     if (base.error) return base;
//     const price = blank(body.price) ? NaN : Number(body.price);
//     const priceUnit = text(body.priceUnit);
//     const packSize = positiveWhole(body.packSize);

//     if (!Number.isFinite(price) || price <= 0) return fail("Price must be more than 0.");
//     if (!priceUnit || priceUnit.length > 20) return fail("Select the price unit.");
//     if (!packSize) return fail("Pack size must be a whole number, more than 0.");
//     return { data: { ...base.data, price: Math.round(price * 100) / 100, priceUnit, packSize } };
// }

// // Receiving goods / delivering goods: quantity and date
// export function validateMovement(body, { pending, available, kind }) {
//     const label = kind === "delivery" ? "Delivery quantity" : "Received quantity";
//     const qty = positiveWhole(body.qty);
//     const date = text(body.date);

//     if (!qty) return fail(`${label} must be a whole number, more than 0.`);
//     if (qty > pending) return fail(`Only ${pending} is pending.`);
//     if (available !== undefined && qty > available) return fail(`Not enough stock. Available: ${available}`);
//     if (!isDate(date) || date > todayIST()) return fail(`Enter a valid ${kind === "delivery" ? "delivery" : "received"} date (not in the future).`);
//     return { data: { qty, date } };
// }

// export function validateClientOrder(body, { isCreate }) {
//     const client = text(body.client);
//     const company = text(body.company);
//     const gstNo = text(body.gstNo).toUpperCase();
//     const contact = text(body.contact);
//     const enquiryRef = text(body.enquiryRef);
//     const productId = positiveWhole(body.productId);
//     const qty = positiveWhole(body.qty);
//     const dueDate = text(body.dueDate);

//     if (!client) return fail("Enter client name.");
//     if (client.length > 150) return fail("Client name can have at most 150 characters.");
//     if (company.length > 150) return fail("Company name can have at most 150 characters.");
//     if (gstNo && !GST_PATTERN.test(gstNo)) return fail("Enter a valid 15-character GSTIN.");
//     if (!/^[0-9+ ()-]{7,20}$/.test(contact)) return fail("Enter a valid client contact number.");
//     if (enquiryRef && !LEAD_SOURCES.includes(enquiryRef)) return fail("Select a valid lead source.");
//     if (!productId) return fail("Select an item.");
//     if (!qty) return fail("Quantity must be a whole number, more than 0.");
//     if (!isDate(dueDate)) return fail("Enter a valid delivery due date.");
//     if (isCreate && dueDate < todayIST()) return fail("Delivery due date cannot be in the past.");

//     return {
//         data: { client, company: company || null, gstNo: gstNo || null, contact, enquiryRef: enquiryRef || null, productId, qty, dueDate },
//     };
// }

// /* ---------- Response shaping ---------- */
// // receipts: [{ receivedDate, qty }] of this order. price, priceUnit and packSize go to Admin only.
// export function toPurchaseOrder(row, receipts, isAdmin) {
//     const r = row.get({ plain: true });
//     const out = {
//         id: r.id,
//         orderNo: r.orderNo,
//         partyId: r.partyId,
//         partyName: r.partyName,
//         productId: r.productId,
//         productName: r.productName,
//         unit: r.unit,
//         qty: r.qty,
//         received: r.received,
//         expectedDate: r.expectedDate ?? "",
//         notes: r.notes ?? "",
//         status: r.status,
//         requestedBy: r.requestedBy,
//         createdAt: dayIST(r.createdAt),
//         receipts: receipts.map((x) => ({ date: x.receivedDate, qty: x.qty })),
//     };
//     if (isAdmin) {
//         out.price = Number(r.price);
//         out.priceUnit = r.priceUnit ?? r.unit;
//         out.packSize = r.packSize;
//     }
//     return out;
// }

// export function toClientOrder(row, deliveries) {
//     const r = row.get({ plain: true });
//     return {
//         id: r.id,
//         orderNo: r.orderNo,
//         client: r.client,
//         company: r.company ?? "",
//         gstNo: r.gstNo ?? "",
//         contact: r.contact,
//         enquiryRef: r.enquiryRef ?? "",
//         productId: r.productId,
//         productName: r.productName,
//         unit: r.unit,
//         qty: r.qty,
//         delivered: r.delivered,
//         dueDate: r.dueDate,
//         status: r.status,
//         createdBy: r.createdBy,
//         createdAt: dayIST(r.createdAt),
//         deliveries: deliveries.map((x) => ({ date: x.deliveredDate, qty: x.qty })),
//     };
// }