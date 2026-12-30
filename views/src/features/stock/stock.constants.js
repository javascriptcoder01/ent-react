// // Place in: features/stock/stock.constants.js
// // Same lists as the server (backend utils/stock.js). The server rejects any other value.
// export const ITEM_CATEGORIES = ["Oil Seal", "V-Belt"];
// export const PARTY_CATEGORIES = ["Oil Seal", "V-Belt", "Consumables"];
// export const ITEM_UNITS = ["Piece", "Set", "Packet", "Box"];
// export const MATERIALS = ["NBR", "Viton", "Silicon"];
// export const PAYMENT_TERMS = ["Advance", "On Delivery", "15 Days Credit", "30 Days Credit", "45 Days Credit"];
// export const PARTY_STATUSES = ["Active", "Inactive"];

// export const STOCK_RESOURCES = ["inventory", "suppliers", "manufacturers"];
// export const STOCK_SAVE_STATUS = { IDLE: "idle", SAVING: "saving", SAVED: "saved", ERROR: "error" };






// Place in: features/stock/stock.constants.js
// Same lists as the server (backend utils/stock.js). The server rejects any other value.
export const ITEM_CATEGORIES = ["Oil Seal", "V-Belt"];
export const PARTY_CATEGORIES = ["Oil Seal", "V-Belt", "Consumables"];
export const ITEM_UNITS = ["Piece", "Set", "Packet", "Box"];
export const MATERIALS = ["NBR", "Viton", "Silicon"];
export const PAYMENT_TERMS = ["Advance", "On Delivery", "15 Days Credit", "30 Days Credit", "45 Days Credit"];
export const PARTY_STATUSES = ["Active", "Inactive"];

export const STOCK_RESOURCES = ["inventory", "suppliers", "manufacturers"];
export const STOCK_SAVE_STATUS = { IDLE: "idle", SAVING: "saving", SAVED: "saved", ERROR: "error" };

// ---------- Orders (Supplier / Manufacturer / Client) ----------
export const PURCHASE_STATUSES = ["Ordered", "Partially Received", "Received", "Cancelled"];
export const OPEN_PURCHASE = ["Ordered", "Partially Received"];
export const CLIENT_STATUSES = ["Open", "Partially Delivered", "Delivered", "Cancelled"];
export const OPEN_CLIENT = ["Open", "Partially Delivered"];
export const LEAD_SOURCES = ["IndiaMART", "Just Dial", "Website", "Reference"];

export const STATUS_TONES = {
    Ordered: "warning", "Partially Received": "primary", Received: "success",
    Open: "warning", "Partially Delivered": "primary", Delivered: "success",
    Cancelled: "danger", Active: "success", Inactive: "danger", // Active / Inactive: Suppliers and Manufacturers
};

// YYYY-MM-DD in India time, the same clock the server uses to check dates
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });