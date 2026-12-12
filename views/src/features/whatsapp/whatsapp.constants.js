export const WA_POLL_MS = 3000; // Campaign List page sends one batch per tick
export const WA_MAX_DELAY_MS = 60000; // same limit as MAX_DELAY_MS in config/whatsapp.js
export const WA_DELAY_PRESETS = [0, 1500, 2000, 3000, 5000];
export const WA_SAVE_STATUS = { IDLE: "idle", SAVING: "saving", SAVED: "saved", ERROR: "error" };

const opts = (list) => list.map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }));
export const WA_TYPES = opts(["text", "media"]);
export const WA_CATEGORIES = opts(["Marketing", "Utility", "Authentication"]);
export const WA_STATUSES = opts(["Approved", "Pending", "Rejected"]);
export const WA_HEADER_FORMATS = opts(["image", "video", "document"]);
export const WA_BUTTON_KINDS = [
    { value: "call", label: "Call" },
    { value: "url", label: "Website" },
    { value: "quick_reply", label: "Quick Reply" },
];
export const WA_EMPTY_FILTERS = { q: "", type: "", status: "", category: "" };

// [status, badge classes, progress-bar color]
export const WA_RECIPIENT_STATUSES = [
    ["queued", "bg-gray-100 text-gray-700", "border border-gray-300 bg-gray-100"],
    ["sent", "bg-indigo-100 text-indigo-700", "bg-[#696cff]"],
    ["delivered", "bg-amber-100 text-amber-700", "bg-[#ffab00]"],
    ["read", "bg-green-100 text-green-700", "bg-[#71dd37]"],
    ["failed", "bg-red-100 text-red-700", "bg-[#ff3e1d]"],
    ["skipped", "bg-gray-100 text-gray-500", "bg-gray-400"],
];