// ledger.constants.js — personal Daily Ledger

export const LEDGER_SECTIONS = [
  { id: "dashboard", label: "Dashboard", icon: "bx-grid-alt" },
  { id: "party", label: "Party Ledger", icon: "bx-user-circle" },
  { id: "daily", label: "Daily Ledger", icon: "bx-calendar" },
  { id: "activity", label: "Activity Log", icon: "bx-history" },
];

// Colours: blue = money received, rust / orange = expenses, red = negative cash
export const IN_CLASS = "text-blue-700";
export const OUT_CLASS = "text-[#b7410e]";
export const NEGATIVE_CLASS = "text-danger";

// Modern look: gradient buttons and section headers
export const BTN_IN = "border-0 bg-linear-to-r from-blue-600 to-indigo-600 text-white shadow-sm hover:from-blue-700 hover:to-indigo-700";
export const BTN_OUT = "border-0 bg-linear-to-r from-[#b7410e] to-orange-500 text-white shadow-sm hover:from-[#9a370c] hover:to-orange-600";
export const BTN_SOFT = "border border-indigo-200 bg-linear-to-r from-indigo-50 to-white text-indigo-700 hover:from-indigo-100";
export const SECTION_HEADER = "flex flex-wrap items-center justify-between gap-2 border-b border-border bg-linear-to-r from-indigo-50 via-white to-white px-5 py-3.5";

export const ENTRY_TYPES = {
  PAYMENT_IN: { label: "Payment received", short: "Received", className: "bg-blue-50 text-blue-700", sign: "+" },
  EXPENSE: { label: "Expense", short: "Expense", className: "bg-orange-50 text-[#b7410e]", sign: "-" },
  REFUND: { label: "Refund", short: "Refund", className: "bg-red-50 text-danger", sign: "-" },
};

export const PARTY_STATUSES = [
  { value: "OPEN", label: "Open" },
  { value: "SETTLED", label: "Settled" },
  { value: "CANCELLED", label: "Cancelled" },
];
export const STATUS_TONES = { OPEN: "info", SETTLED: "success", CANCELLED: "neutral" };

export const FIELD_LABELS = {
  name: "Party name",
  deal_amount: "Deal amount",
  status: "Status",
  party_id: "Party",
  type: "Type",
  expense_name: "Expense name",
  paid_to: "Paid to",
  amount: "Amount",
  entry_date: "Entry date",
  is_void: "Void",
  void_reason: "Void reason",
};
