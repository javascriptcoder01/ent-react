// billbook.constants.js

export const ENTRY_TYPES = [
  { value: "DEBIT", label: "Debit" },
  { value: "CREDIT", label: "Credit" },
];

export const PAYMENT_STATUSES = [
  { value: "PAID", label: "Paid" },
  { value: "PARTIAL", label: "Partially paid" },
  { value: "UNPAID", label: "Unpaid" },
];

export const PARTY_TYPES = [
  { value: "CLIENT", label: "Client" },
  { value: "VENDOR", label: "Vendor" },
  { value: "EMPLOYEE", label: "Employee" },
  { value: "OTHER", label: "Other" },
];

export const ACCOUNT_TYPES = [
  { value: "CASH", label: "Cash" },
  { value: "BANK", label: "Bank" },
  { value: "UPI", label: "UPI" },
  { value: "CARD", label: "Card" },
  { value: "OTHER", label: "Other" },
];

// Badge classes, same style as WA_RECIPIENT_STATUSES
export const BADGE_CLASSES = {
  DEBIT: "bg-red-100 text-red-700",
  CREDIT: "bg-green-100 text-green-700",
  PAID: "bg-green-100 text-green-700",
  PARTIAL: "bg-amber-100 text-amber-700",
  UNPAID: "bg-red-100 text-red-700",
};

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MIN_YEAR = 2021; // same as the server (utils/billbook.js)
export const PERIOD_TYPES = [
  { value: "month", label: "Monthly" },
  { value: "year", label: "Yearly" },
  { value: "custom", label: "Custom" },
];
export const PAGE_SIZE = 25;
export const UPCOMING_DAYS = 7;

export const BILLBOOK_TABS = [
  { id: "dashboard", label: "Dashboard", icon: "bx-pie-chart-alt-2" },
  { id: "entries", label: "Entries", icon: "bx-list-ul" },
  { id: "settings", label: "Settings", icon: "bx-cog", adminOnly: true },
];

// Badge tones (components/common/Badge) for types and payment statuses
export const BADGE_TONES = { DEBIT: "danger", CREDIT: "success", PAID: "success", PARTIAL: "warning", UNPAID: "danger" };
export const STATUS_LABELS = { PAID: "Paid", PARTIAL: "Partial", UNPAID: "Unpaid" };

export const MAX_ATTACHMENT_MB = 5; // same as the server
export const ATTACHMENT_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";

// Field names in the change log ("History")
export const FIELD_LABELS = {
  type: "Type",
  entry_date: "Date",
  category_id: "Category",
  account_id: "Account",
  party_type: "Party type",
  party_id: "Party",
  party_name: "Party name",
  bill_no: "Bill no",
  lead_id: "Lead",
  description: "Description",
  reference_no: "Reference no",
  amount: "Amount",
  tax_amount: "Tax",
  total_amount: "Total",
  paid_amount: "Paid",
  payment_status: "Status",
  payment_date: "Payment date",
  due_date: "Due date",
  attachment: "Attachment",
  notes: "Notes",
};
export const MONEY_FIELDS = ["amount", "tax_amount", "total_amount", "paid_amount"];
export const LOG_ACTIONS = { CREATE: "Created", UPDATE: "Updated", DELETE: "Deleted", RESTORE: "Restored" };
