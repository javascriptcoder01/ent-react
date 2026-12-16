// ================= Bill Book: personal Daily Ledger =================
// Parties (bookings with a deal amount), money entries, saved expense names and the activity log.
// Tables: sql/billbook_ledger.sql (run manually). Separate from the Bill Book tables, so personal figures never reach company reports.
// Optional columns marked "hidden" exist for later; the UI does not show them yet.
import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";

const money = { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 };

// JSON column; MariaDB returns JSON as a string, so parse it on read
const jsonField = (name) => ({
  type: DataTypes.JSON,
  allowNull: true,
  get() {
    const value = this.getDataValue(name);
    return typeof value === "string" ? JSON.parse(value) : value;
  },
});

const LedgerParty = sequelize.define(
  "LedgerParty",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING(150), allowNull: false },
    client_id: { type: DataTypes.INTEGER, allowNull: true }, // hidden
    phone: { type: DataTypes.STRING(20), allowNull: true }, // hidden
    event_name: { type: DataTypes.STRING(200), allowNull: true }, // hidden
    deal_amount: money,
    status: { type: DataTypes.ENUM("OPEN", "SETTLED", "CANCELLED"), allowNull: false, defaultValue: "OPEN" },
    note: { type: DataTypes.TEXT, allowNull: true }, // hidden
    created_by: { type: DataTypes.STRING, allowNull: true },
    updated_by: { type: DataTypes.STRING, allowNull: true },
  },
  { timestamps: true, tableName: "ledger_parties" }
);
// LedgerParty.sync({ alter: true });

const LedgerEntry = sequelize.define(
  "LedgerEntry",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    party_id: { type: DataTypes.INTEGER, allowNull: true }, // NULL = general daily expense
    type: { type: DataTypes.ENUM("PAYMENT_IN", "EXPENSE", "REFUND"), allowNull: false },
    expense_name: { type: DataTypes.STRING(100), allowNull: true },
    paid_to: { type: DataTypes.STRING(150), allowNull: true },
    amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false }, // always > 0
    entry_date: { type: DataTypes.DATEONLY, allowNull: false },
    payment_mode: { type: DataTypes.STRING(30), allowNull: true }, // CASH | NEFT | CHEQUE | UPI. NULL (old entries) is shown as Cash
    mode_details: jsonField("mode_details"), // optional details of the mode (account / cheque / UPI fields, receipt info)
    note: { type: DataTypes.TEXT, allowNull: true }, // hidden
    attachment: { type: DataTypes.STRING(255), allowNull: true }, // hidden
    is_void: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    void_reason: { type: DataTypes.STRING(500), allowNull: true }, // hidden
    voided_by: { type: DataTypes.STRING, allowNull: true },
    voided_at: { type: DataTypes.DATE, allowNull: true },
    created_by: { type: DataTypes.STRING, allowNull: true },
    updated_by: { type: DataTypes.STRING, allowNull: true },
  },
  { timestamps: true, tableName: "ledger_entries" }
);
// LedgerEntry.sync({ alter: true });

// UPI receipt (JPEG / JPG / PDF, up to 5 MB). Saved in the database, like the tutorial PDFs,
// because the server's folders are emptied on every deploy. One receipt per entry.
const LedgerEntryReceipt = sequelize.define(
  "LedgerEntryReceipt",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    entry_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    file_name: { type: DataTypes.STRING(255), allowNull: false },
    mime_type: { type: DataTypes.STRING(100), allowNull: false },
    file_size: { type: DataTypes.INTEGER, allowNull: false },
    file_data: { type: DataTypes.BLOB("long"), allowNull: false },
  },
  { timestamps: true, tableName: "ledger_entry_receipts" }
);
// LedgerEntryReceipt.sync({ alter: true });

const LedgerExpenseName = sequelize.define(
  "LedgerExpenseName",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING(100), allowNull: false },
    use_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    last_used_at: { type: DataTypes.DATE, allowNull: true },
  },
  { timestamps: true, tableName: "ledger_expense_names" }
);
// LedgerExpenseName.sync({ alter: true });

const LedgerActivityLog = sequelize.define(
  "LedgerActivityLog",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    entity: { type: DataTypes.ENUM("PARTY", "ENTRY"), allowNull: false },
    entity_id: { type: DataTypes.INTEGER, allowNull: false },
    party_id: { type: DataTypes.INTEGER, allowNull: true },
    action: { type: DataTypes.ENUM("CREATE", "UPDATE", "VOID"), allowNull: false },
    changes: jsonField("changes"), // { field: [oldValue, newValue] }
    done_by: { type: DataTypes.STRING, allowNull: true },
  },
  { timestamps: true, updatedAt: false, tableName: "ledger_activity_logs" }
);
// LedgerActivityLog.sync({ alter: true });

LedgerEntry.belongsTo(LedgerParty, { foreignKey: "party_id", as: "party", constraints: false });
LedgerParty.hasMany(LedgerEntry, { foreignKey: "party_id", as: "entries", constraints: false });

export { LedgerParty, LedgerEntry, LedgerEntryReceipt, LedgerExpenseName, LedgerActivityLog };