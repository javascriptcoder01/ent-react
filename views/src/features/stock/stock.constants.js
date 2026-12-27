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