// // DUMMY DATA LAYER. Every action below maps to one future API route.
// // Data is kept in memory, so a page refresh resets it.
// import { useSyncExternalStore } from "react";

// export const CATEGORIES = ["Oil Seal", "V-Belt", "Consumables"];
// export const UNITS = ["Piece", "Set", "Packet", "Box", "Sheet", "Dozen", "Kg", "Litre", "Metre"];
// export const PAYMENT_TERMS = ["Advance", "On Delivery", "15 Days Credit", "30 Days Credit", "45 Days Credit"];
// export const OPEN_PURCHASE = ["Ordered", "Partially Received"];
// export const OPEN_CLIENT = ["Open", "Partially Delivered"];
// export const STATUS_TONES = {
//     Ordered: "warning", "Partially Received": "primary", Received: "success",
//     Open: "warning", "Partially Delivered": "primary", Delivered: "success",
//     Cancelled: "danger", Active: "success", Inactive: "danger",
// };

// export const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time

// let state = {
//     role: "admin", // "admin" | "employee" | "noaccess"  (replace with your auth)
//     suppliers: [
//         { id: 1, name: "Sharma Rubber Traders", contactPerson: "R. Sharma", contact: "9800000001", email: "sales@sharma.example", address: "Burari, Delhi", gst: "", category: "Oil Seal", leadDays: 5, paymentTerms: "15 Days Credit", status: "Active" },
//     ],
//     manufacturers: [
//         { id: 1, name: "Delta Polymer Works", contactPerson: "A. Khan", contact: "9800000002", email: "orders@delta.example", address: "Sahibabad, Ghaziabad", gst: "", category: "Oil Seal", leadDays: 15, moq: 500, paymentTerms: "Advance", status: "Active" },
//     ],
//     inventory: [
//         { id: 1, sku: "OS-25-52-7", name: "Oil Seal BW 25-52-7", category: "Oil Seal", size: "25 x 52 x 7 mm", spec: "NBR", unit: "Piece", qty: 120, reorder: 50, price: 22, rack: "A-01" },
//         { id: 2, sku: "VB-B52", name: "V-Belt B52", category: "V-Belt", size: "B52 (17 x 11 mm)", spec: "NBR", unit: "Piece", qty: 18, reorder: 25, price: 260, rack: "B-03" },
//         { id: 3, sku: "OS-30-52-7", name: "Oil Seal BW 30-52-7", category: "Oil Seal", size: "30 x 52 x 7 mm", spec: "Viton", unit: "Piece", qty: 40, reorder: 10, price: 45, rack: "A-02" },
//     ],
//     supplierOrders: [],
//     manufacturerOrders: [],
//     clientOrders: [],
//     logs: [],
// };

// const listeners = new Set();
// const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
// const commit = (patch) => {
//     state = { ...state, ...patch };
//     listeners.forEach((fn) => fn());
// };

// export const useStore = () => useSyncExternalStore(subscribe, () => state, () => state);
// export const getState = () => state;
// export const setRole = (role) => commit({ role });

// // Replace the item / party lists with the database copy (the Orders screens still use this in-memory store)
// export function hydrateStore({ inventory, suppliers, manufacturers }) {
//     const patch = {};
//     if (inventory) patch.inventory = inventory;
//     if (suppliers) patch.suppliers = suppliers;
//     if (manufacturers) patch.manufacturers = manufacturers;
//     if (Object.keys(patch).length) commit(patch);
// }

// const userName = () => (state.role === "admin" ? "Admin" : "Employee");
// const nextId = (list) => Math.max(0, ...list.map((x) => x.id)) + 1;
// const find = (key, id) => state[key].find((x) => x.id === Number(id));
// const replace = (key, id, patch) => state[key].map((x) => (x.id === id ? { ...x, ...patch } : x));
// const log = (module, action, details) =>
//     commit({ logs: [{ id: nextId(state.logs), at: new Date().toISOString(), user: userName(), module, action, details }, ...state.logs] });

// const requireAdmin = () => {
//     if (state.role !== "admin") throw new Error("Only Admin can do this");
// };
// const positive = (n, label) => {
//     const v = Number(n);
//     if (!(v > 0)) throw new Error(`${label} must be more than 0`);
//     return v;
// };

// const LABELS = { suppliers: "Suppliers", manufacturers: "Manufacturers", inventory: "Inventory", supplierOrders: "Supplier Orders", manufacturerOrders: "Manufacturer Orders", clientOrders: "Client Orders" };

// /* ---------- Suppliers, Manufacturers, Inventory ---------- */
// // Page already checks the permission. Only Admin can set or change the price.
// export function saveRecord(key, record) {
//     if (record.id) {
//         const old = find(key, record.id);
//         const next = state.role === "admin" || !("price" in old) ? record : { ...record, price: old.price };
//         commit({ [key]: replace(key, record.id, next) });
//         const changes = Object.keys(next).filter((k) => String(old[k]) !== String(next[k])).map((k) => `${k}: ${old[k]} → ${next[k]}`);
//         log(LABELS[key], "Updated", `${next.name}. ${changes.join(", ") || "No changes"}`);
//     } else {
//         const created = state.role === "admin" ? record : { ...record, price: 0 };
//         commit({ [key]: [...state[key], { ...created, id: nextId(state[key]) }] });
//         log(LABELS[key], "Created", record.name);
//     }
// }

// export function deleteRecord(key, id) {
//     requireAdmin();
//     const used =
//         key === "inventory"
//             ? [...state.supplierOrders, ...state.manufacturerOrders].some((o) => o.productId === id && OPEN_PURCHASE.includes(o.status)) ||
//             state.clientOrders.some((o) => o.productId === id && OPEN_CLIENT.includes(o.status))
//             : state[key === "suppliers" ? "supplierOrders" : "manufacturerOrders"].some((o) => o.partyId === id && OPEN_PURCHASE.includes(o.status));
//     if (used) throw new Error("It has open orders. Close them first.");
//     const { name } = find(key, id);
//     commit({ [key]: state[key].filter((x) => x.id !== id) });
//     log(LABELS[key], "Deleted", name);
// }

// /* ---------- Supplier / Manufacturer orders ---------- */
// const partyOf = (key, id) => find(key === "supplierOrders" ? "suppliers" : "manufacturers", id);
// const changesText = (old, patch) =>
//     Object.keys(patch).filter((k) => String(old[k] ?? "") !== String(patch[k] ?? "")).map((k) => `${k}: ${old[k] ?? "-"} → ${patch[k]}`).join(", ");

// export function createPurchaseOrder(key, { partyId, productId, qty, expectedDate, notes }) {
//     const product = find("inventory", productId);
//     if (!partyId || !product) throw new Error("Select a party and an item");
//     const order = {
//         id: nextId(state[key]), partyId: Number(partyId), productId: product.id, productName: product.name, unit: product.unit,
//         partyName: find(key === "supplierOrders" ? "suppliers" : "manufacturers", partyId).name,
//         qty: positive(qty, "Quantity"), expectedDate, notes, status: "Ordered", received: 0, receipts: [],
//         price: product.price, priceUnit: product.unit, packSize: 1, // price comes from Inventory, shown to Admin only
//         requestedBy: userName(), createdAt: today(),
//     };
//     commit({ [key]: [order, ...state[key]] });
//     log(LABELS[key], "Ordered", `#${order.id}: ${order.qty} ${order.unit} of ${order.productName} from ${order.partyName}`);
// }

// // Admin corrects a mistake or changes the quantity
// export function updatePurchaseOrder(key, id, values) {
//     requireAdmin();
//     const order = find(key, id);
//     if (order.status === "Cancelled") throw new Error("Cancelled order cannot be updated");
//     const product = find("inventory", values.productId);
//     const partyId = Number(values.partyId);
//     const qty = positive(values.qty, "Quantity");
//     if (qty < order.received) throw new Error(`Already received ${order.received}. Quantity cannot be less.`);
//     if (order.received > 0 && (product.id !== order.productId || partyId !== order.partyId)) throw new Error("Goods are already received, so item and party cannot change");
//     const patch = {
//         partyId, partyName: partyOf(key, partyId).name, productId: product.id, productName: product.name, unit: product.unit,
//         qty, expectedDate: values.expectedDate, notes: values.notes,
//         price: positive(values.price, "Price"), priceUnit: values.priceUnit, packSize: positive(values.packSize, "Pack size"),
//         status: order.received === 0 ? "Ordered" : order.received === qty ? "Received" : "Partially Received",
//     };
//     commit({ [key]: replace(key, id, patch) });
//     const { partyId: _p, productId: _i, ...shown } = patch;
//     log(LABELS[key], "Updated", `#${id}. ${changesText(order, shown) || "No changes"}`);
// }

// export function cancelPurchaseOrder(key, id) {
//     requireAdmin();
//     if (find(key, id).status !== "Ordered") throw new Error("Only an order with nothing received can be cancelled");
//     commit({ [key]: replace(key, id, { status: "Cancelled" }) });
//     log(LABELS[key], "Cancelled", `#${id}`);
// }

// // Receiving goods adds the quantity to Inventory automatically
// export function receivePurchaseOrder(key, id, { qty, date }) {
//     const order = find(key, id);
//     if (!OPEN_PURCHASE.includes(order.status)) throw new Error("Order is already closed");
//     const n = positive(qty, "Received quantity");
//     if (n > order.qty - order.received) throw new Error(`Only ${order.qty - order.received} is pending`);
//     const product = find("inventory", order.productId);
//     const received = order.received + n;
//     commit({
//         [key]: replace(key, id, { received, status: received === order.qty ? "Received" : "Partially Received", receipts: [...order.receipts, { date, qty: n }] }),
//         inventory: replace("inventory", product.id, { qty: product.qty + n }),
//     });
//     log(LABELS[key], "Received", `#${id}: ${n} ${order.unit} on ${date}. Stock of ${product.name}: ${product.qty} → ${product.qty + n}`);
// }

// /* ---------- Client orders ---------- */
// export function createClientOrder({ client, company, gstNo, contact, enquiryRef, productId, qty, dueDate }) {
//     const product = find("inventory", productId);
//     if (!client?.trim() || !product) throw new Error("Enter client name and select an item");
//     const order = {
//         id: nextId(state.clientOrders), client, company: company || "", gstNo: gstNo || "", contact, enquiryRef,
//         productId: product.id, productName: product.name, unit: product.unit,
//         qty: positive(qty, "Quantity"), delivered: 0, dueDate, status: "Open", deliveries: [], createdBy: userName(),
//     };
//     commit({ clientOrders: [order, ...state.clientOrders] });
//     log("Client Orders", "Created", `#${order.id}: ${order.qty} ${order.unit} of ${order.productName} for ${client}`);
// }

// export function updateClientOrder(id, values) {
//     requireAdmin();
//     const order = find("clientOrders", id);
//     if (order.status === "Cancelled") throw new Error("Cancelled order cannot be updated");
//     const product = find("inventory", values.productId);
//     const qty = positive(values.qty, "Quantity");
//     if (!values.client?.trim()) throw new Error("Enter client name");
//     if (qty < order.delivered) throw new Error(`Already delivered ${order.delivered}. Quantity cannot be less.`);
//     if (order.delivered > 0 && product.id !== order.productId) throw new Error("Goods are already delivered, so item cannot change");
//     const patch = {
//         client: values.client, company: values.company || "", gstNo: values.gstNo || "", contact: values.contact,
//         enquiryRef: values.enquiryRef, dueDate: values.dueDate,
//         productId: product.id, productName: product.name, unit: product.unit, qty,
//         status: order.delivered === 0 ? "Open" : order.delivered === qty ? "Delivered" : "Partially Delivered",
//     };
//     commit({ clientOrders: replace("clientOrders", id, patch) });
//     const { productId: _i, ...shown } = patch;
//     log("Client Orders", "Updated", `#${id}. ${changesText(order, shown) || "No changes"}`);
// }

// // Delivering reduces the quantity in Inventory
// export function deliverClientOrder(id, { qty, date }) {
//     const order = find("clientOrders", id);
//     if (!OPEN_CLIENT.includes(order.status)) throw new Error("Order is already closed");
//     const n = positive(qty, "Delivery quantity");
//     const product = find("inventory", order.productId);
//     if (n > order.qty - order.delivered) throw new Error(`Only ${order.qty - order.delivered} is pending`);
//     if (n > product.qty) throw new Error(`Not enough stock. Available: ${product.qty}`);
//     const delivered = order.delivered + n;
//     commit({
//         clientOrders: replace("clientOrders", id, { delivered, status: delivered === order.qty ? "Delivered" : "Partially Delivered", deliveries: [...order.deliveries, { date, qty: n }] }),
//         inventory: replace("inventory", product.id, { qty: product.qty - n }),
//     });
//     log("Client Orders", "Delivered", `#${id}: ${n} ${order.unit} on ${date}. Stock of ${product.name}: ${product.qty} → ${product.qty - n}`);
// }

// export function cancelClientOrder(id) {
//     const order = find("clientOrders", id);
//     if (!OPEN_CLIENT.includes(order.status)) throw new Error("Order is already closed");
//     commit({ clientOrders: replace("clientOrders", id, { status: "Cancelled" }) });
//     log("Client Orders", "Cancelled", `#${id}`);
// }