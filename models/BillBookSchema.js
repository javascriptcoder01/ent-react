// ================= Bill Book =================
// Categories, payment accounts, bill entries (DEBIT = money out, CREDIT = money in) and the entry change log.
// Tables: sql/billbook_tables.sql (run manually). The sync lines below are kept commented out for future use only.
import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";

const money = (defaultValue = 0) => ({ type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue });

// JSON column; MariaDB returns JSON as a string, so parse it on read (same as jsonField in MgmtSchema.js)
const jsonField = (name, allowNull = true) => ({
  type: DataTypes.JSON,
  allowNull,
  get() {
    const value = this.getDataValue(name);
    return typeof value === "string" ? JSON.parse(value) : value;
  },
});

const BillCategory = sequelize.define(
  "BillCategory",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING(100), allowNull: false },
    type: { type: DataTypes.ENUM("DEBIT", "CREDIT"), allowNull: false },
    color: { type: DataTypes.STRING(7), allowNull: true }, // "#RRGGBB"
    status: { type: DataTypes.ENUM("Active", "Inactive"), allowNull: false, defaultValue: "Active" },
    created_by: { type: DataTypes.STRING, allowNull: true },
  },
  {
    timestamps: true,
    tableName: "bill_categories",
  }
);
// BillCategory.sync({ alter: true });

const BillAccount = sequelize.define(
  "BillAccount",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING(100), allowNull: false },
    type: { type: DataTypes.ENUM("CASH", "BANK", "UPI", "CARD", "OTHER"), allowNull: false, defaultValue: "CASH" },
    account_no: { type: DataTypes.STRING(50), allowNull: true },
    opening_balance: money(),
    status: { type: DataTypes.ENUM("Active", "Inactive"), allowNull: false, defaultValue: "Active" },
    created_by: { type: DataTypes.STRING, allowNull: true },
  },
  {
    timestamps: true,
    tableName: "bill_accounts",
  }
);
// BillAccount.sync({ alter: true });

const BillEntry = sequelize.define(
  "BillEntry",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    entry_no: { type: DataTypes.STRING(20), allowNull: false }, // "DR-2026-00001"
    type: { type: DataTypes.ENUM("DEBIT", "CREDIT"), allowNull: false },
    entry_date: { type: DataTypes.DATEONLY, allowNull: false },
    category_id: { type: DataTypes.INTEGER, allowNull: false },
    account_id: { type: DataTypes.INTEGER, allowNull: true },
    party_type: { type: DataTypes.ENUM("CLIENT", "VENDOR", "EMPLOYEE", "OTHER"), allowNull: true },
    party_id: { type: DataTypes.INTEGER, allowNull: true },
    party_name: { type: DataTypes.STRING(150), allowNull: true },
    bill_no: { type: DataTypes.STRING(100), allowNull: true }, // the party's bill / invoice number
    lead_id: { type: DataTypes.INTEGER, allowNull: true }, // leads.id when the entry belongs to a lead
    description: { type: DataTypes.STRING(500), allowNull: true },
    reference_no: { type: DataTypes.STRING(100), allowNull: true },
    amount: money(),
    tax_amount: money(),
    total_amount: money(), // amount + tax_amount
    paid_amount: money(),
    payment_status: { type: DataTypes.ENUM("UNPAID", "PARTIAL", "PAID"), allowNull: false, defaultValue: "UNPAID" },
    payment_date: { type: DataTypes.DATEONLY, allowNull: true }, // date of the latest payment
    due_date: { type: DataTypes.DATEONLY, allowNull: true },
    attachment: { type: DataTypes.STRING(255), allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    created_by: { type: DataTypes.STRING, allowNull: true },
    updated_by: { type: DataTypes.STRING, allowNull: true },
  },
  {
    timestamps: true,
    paranoid: true, // DELETE sets deletedAt; the row stays for the audit trail
    tableName: "bill_entries",
  }
);
// BillEntry.sync({ alter: true });

const BillEntryLog = sequelize.define(
  "BillEntryLog",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    entry_id: { type: DataTypes.INTEGER, allowNull: false },
    action: { type: DataTypes.ENUM("CREATE", "UPDATE", "DELETE", "RESTORE"), allowNull: false },
    changes: jsonField("changes"), // { field: [oldValue, newValue] }
    done_by: { type: DataTypes.STRING, allowNull: true },
  },
  {
    timestamps: true,
    updatedAt: false, // a log row is never edited
    tableName: "bill_entry_logs",
  }
);
// BillEntryLog.sync({ alter: true });

// ---------- Associations ----------
BillEntry.belongsTo(BillCategory, { foreignKey: "category_id", as: "category" });
BillEntry.belongsTo(BillAccount, { foreignKey: "account_id", as: "account" });
BillEntry.hasMany(BillEntryLog, { foreignKey: "entry_id", as: "logs", constraints: false });
BillCategory.hasMany(BillEntry, { foreignKey: "category_id", constraints: false });
BillAccount.hasMany(BillEntry, { foreignKey: "account_id", constraints: false });

export { BillCategory, BillAccount, BillEntry, BillEntryLog };
