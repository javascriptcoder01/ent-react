// DUMMY DATA LAYER. Every action below maps to one future API route.
// Data is kept in memory, so a page refresh resets it.
import { useSyncExternalStore } from "react";

export const CATEGORIES = ["Oil Seal", "V-Belt", "Consumables"];
export const UNITS = ["Piece", "Set", "Packet", "Box", "Sheet", "Dozen", "Kg", "Litre", "Metre"];
export const PAYMENT_TERMS = ["Advance", "On Delivery", "15 Days Credit", "30 Days Credit", "45 Days Credit"];
export const OPEN_PURCHASE = ["Pending Approval", "Approved", "Partially Received"];
export const OPEN_CLIENT = ["Open", "Partially Delivered"];
export const STATUS_TONES = {
    "Pending Approval": "warning", Approved: "info", "Partially Received": "primary", Received: "success",
    Rejected: "danger", Open: "warning", "Partially Delivered": "primary", Delivered: "success",
    Cancelled: "danger", Active: "success", Inactive: "danger",
};

export const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time

let state = {
    role: "admin", // "admin" | "employee" | "noaccess"  (replace with your auth)
    suppliers: [
        { id: 1, name: "Sharma Rubber Traders", contactPerson: "R. Sharma", contact: "9800000001", email: "sales@sharma.example", address: "Burari, Delhi", gst: "", category: "Consumables", leadDays: 5, paymentTerms: "15 Days Credit", status: "Active" },
    ],
    manufacturers: [
        { id: 1, name: "Delta Polymer Works", contactPerson: "A. Khan", contact: "9800000002", email: "orders@delta.example", address: "Sahibabad, Ghaziabad", gst: "", category: "Oil Seal", leadDays: 15, moq: 500, paymentTerms: "Advance", status: "Active" },
    ],
    inventory: [
        { id: 1, sku: "OS-25-52-7", name: "Oil Seal BW 25-52-7", category: "Oil Seal", size: "25 x 52 x 7 mm", spec: "NBR, Double Lip", unit: "Piece", qty: 120, reorder: 50, price: 22, rack: "A-01" },
        { id: 2, sku: "VB-B52", name: "V-Belt B52", category: "V-Belt", size: "B52 (17 x 11 mm)", spec: "Classical, Wrapped", unit: "Piece", qty: 18, reorder: 25, price: 260, rack: "B-03" },
        { id: 3, sku: "CN-GRS-1", name: "Grease 1 Kg", category: "Consumables", size: "1 Kg", spec: "", unit: "Packet", qty: 40, reorder: 10, price: 180, rack: "C-02" },
    ],
    supplierOrders: [],
    manufacturerOrders: [],
    clientOrders: [],
    logs: [],
};

const listeners = new Set();
const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const commit = (patch) => {
    state = { ...state, ...patch };
    listeners.forEach((fn) => fn());
};

export const useStore = () => useSyncExternalStore(subscribe, () => state, () => state);
export const getState = () => state;
export const setRole = (role) => commit({ role });

const userName = () => (state.role === "admin" ? "Admin" : "Employee");
const nextId = (list) => Math.max(0, ...list.map((x) => x.id)) + 1;
const find = (key, id) => state[key].find((x) => x.id === Number(id));
const replace = (key, id, patch) => state[key].map((x) => (x.id === id ? { ...x, ...patch } : x));
const log = (module, action, details) =>
    commit({ logs: [{ id: nextId(state.logs), at: new Date().toISOString(), user: userName(), module, action, details }, ...state.logs] });

const requireAdmin = () => {
    if (state.role !== "admin") throw new Error("Only Admin can do this");
};
const positive = (n, label) => {
    const v = Number(n);
    if (!(v > 0)) throw new Error(`${label} must be more than 0`);
    return v;
};

const LABELS = { suppliers: "Suppliers", manufacturers: "Manufacturers", inventory: "Inventory", supplierOrders: "Supplier Orders", manufacturerOrders: "Manufacturer Orders", clientOrders: "Client Orders" };

/* ---------- Suppliers, Manufacturers, Inventory (Admin) ---------- */
export function saveRecord(key, record) {
    requireAdmin();
    if (record.id) {
        const old = find(key, record.id);
        commit({ [key]: replace(key, record.id, record) });
        const changes = Object.keys(record).filter((k) => String(old[k]) !== String(record[k])).map((k) => `${k}: ${old[k]} → ${record[k]}`);
        log(LABELS[key], "Updated", `${record.name}. ${changes.join(", ") || "No changes"}`);
    } else {
        commit({ [key]: [...state[key], { ...record, id: nextId(state[key]) }] });
        log(LABELS[key], "Created", record.name);
    }
}

export function deleteRecord(key, id) {
    requireAdmin();
    const used =
        key === "inventory"
            ? [...state.supplierOrders, ...state.manufacturerOrders].some((o) => o.productId === id && OPEN_PURCHASE.includes(o.status)) ||
            state.clientOrders.some((o) => o.productId === id && OPEN_CLIENT.includes(o.status))
            : state[key === "suppliers" ? "supplierOrders" : "manufacturerOrders"].some((o) => o.partyId === id && OPEN_PURCHASE.includes(o.status));
    if (used) throw new Error("It has open orders. Close them first.");
    const { name } = find(key, id);
    commit({ [key]: state[key].filter((x) => x.id !== id) });
    log(LABELS[key], "Deleted", name);
}

/* ---------- Supplier / Manufacturer orders ---------- */
export function createPurchaseOrder(key, { partyId, productId, qty, expectedDate, notes }) {
    const product = find("inventory", productId);
    if (!partyId || !product) throw new Error("Select a party and an item");
    const order = {
        id: nextId(state[key]), partyId: Number(partyId), productId: product.id, productName: product.name, unit: product.unit,
        partyName: find(key === "supplierOrders" ? "suppliers" : "manufacturers", partyId).name,
        qty: positive(qty, "Quantity"), expectedDate, notes, status: "Pending Approval", received: 0, receipts: [],
        price: null, priceUnit: null, packSize: 1, requestedBy: userName(), createdAt: today(),
    };
    commit({ [key]: [order, ...state[key]] });
    log(LABELS[key], "Requested", `#${order.id}: ${order.qty} ${order.unit} of ${order.productName} from ${order.partyName}`);
}

export function approvePurchaseOrder(key, id, { price, priceUnit, packSize }) {
    requireAdmin();
    const order = find(key, id);
    if (order.status !== "Pending Approval") throw new Error("Order is not waiting for approval");
    const patch = { status: "Approved", price: positive(price, "Price"), priceUnit, packSize: positive(packSize, "Pack size") };
    commit({ [key]: replace(key, id, patch) });
    log(LABELS[key], "Approved", `#${id} at ₹${patch.price} per ${priceUnit}`);
}

export function rejectPurchaseOrder(key, id, reason) {
    requireAdmin();
    if (find(key, id).status !== "Pending Approval") throw new Error("Order is not waiting for approval");
    commit({ [key]: replace(key, id, { status: "Rejected", rejectReason: reason }) });
    log(LABELS[key], "Rejected", `#${id}. ${reason || "No reason given"}`);
}

// Receiving goods adds the quantity to Inventory automatically
export function receivePurchaseOrder(key, id, { qty, date }) {
    const order = find(key, id);
    if (!["Approved", "Partially Received"].includes(order.status)) throw new Error("Order must be approved first");
    const n = positive(qty, "Received quantity");
    if (n > order.qty - order.received) throw new Error(`Only ${order.qty - order.received} is pending`);
    const product = find("inventory", order.productId);
    const received = order.received + n;
    commit({
        [key]: replace(key, id, { received, status: received === order.qty ? "Received" : "Partially Received", receipts: [...order.receipts, { date, qty: n }] }),
        inventory: replace("inventory", product.id, { qty: product.qty + n }),
    });
    log(LABELS[key], "Received", `#${id}: ${n} ${order.unit} on ${date}. Stock of ${product.name}: ${product.qty} → ${product.qty + n}`);
}

/* ---------- Client orders ---------- */
export function createClientOrder({ client, contact, enquiryRef, productId, qty, dueDate }) {
    const product = find("inventory", productId);
    if (!client?.trim() || !product) throw new Error("Enter client name and select an item");
    const order = {
        id: nextId(state.clientOrders), client, contact, enquiryRef, productId: product.id, productName: product.name, unit: product.unit,
        qty: positive(qty, "Quantity"), delivered: 0, dueDate, status: "Open", deliveries: [], createdBy: userName(),
    };
    commit({ clientOrders: [order, ...state.clientOrders] });
    log("Client Orders", "Created", `#${order.id}: ${order.qty} ${order.unit} of ${order.productName} for ${client}`);
}

// Delivering reduces the quantity in Inventory
export function deliverClientOrder(id, { qty, date }) {
    const order = find("clientOrders", id);
    if (!OPEN_CLIENT.includes(order.status)) throw new Error("Order is already closed");
    const n = positive(qty, "Delivery quantity");
    const product = find("inventory", order.productId);
    if (n > order.qty - order.delivered) throw new Error(`Only ${order.qty - order.delivered} is pending`);
    if (n > product.qty) throw new Error(`Not enough stock. Available: ${product.qty}`);
    const delivered = order.delivered + n;
    commit({
        clientOrders: replace("clientOrders", id, { delivered, status: delivered === order.qty ? "Delivered" : "Partially Delivered", deliveries: [...order.deliveries, { date, qty: n }] }),
        inventory: replace("inventory", product.id, { qty: product.qty - n }),
    });
    log("Client Orders", "Delivered", `#${id}: ${n} ${order.unit} on ${date}. Stock of ${product.name}: ${product.qty} → ${product.qty - n}`);
}

export function cancelClientOrder(id) {
    const order = find("clientOrders", id);
    if (!OPEN_CLIENT.includes(order.status)) throw new Error("Order is already closed");
    commit({ clientOrders: replace("clientOrders", id, { status: "Cancelled" }) });
    log("Client Orders", "Cancelled", `#${id}`);
}