import { DataTypes, Sequelize } from "sequelize";
import { sequelize } from "../db.js";


const SalesTeam = sequelize.define(
  "SalesTeam",
  {
    app_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    employee_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    emp_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    emp_username: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    category: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    states: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    cities: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("Active", "Inactive"),
      defaultValue: "Active",
      allowNull: false,
    },
  },
  {
    timestamps: true,
    tableName: "salesteam",
  }
);
// SalesTeam.sync()
const Lead = sequelize.define(
  "Lead",
  {
    app_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    client_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    address_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    event_type: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    venue: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    event_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    requirement: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    people_count: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    lead_source: {
      type: DataTypes.STRING,
      allowNull: true, // Add Lead form ab nahi bhejta
    },
    lead_status: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    state: {
      type: DataTypes.STRING(5),
      allowNull: true, // anjaan city ka state code nahi hota
    },
    city: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    priority: {
      type: DataTypes.ENUM("high", "medium", "low", "urgent"),
      allowNull: false,
    },
    next_followup: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    additional_details: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    last_followup: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    createdBy: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  },
  {
    timestamps: true,
    tableName: "leads",
  }
);
// Lead.sync({alter:true})

// Lead ke event ka address (sql/leads_add_lead_entry.sql)
const LeadAddress = sequelize.define(
  "LeadAddress",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    venue: { type: DataTypes.STRING, allowNull: true },
    address: { type: DataTypes.STRING(500), allowNull: true }, // line 1 + 2 ek field mein
    state: { type: DataTypes.STRING(5), allowNull: true },
    city: { type: DataTypes.STRING, allowNull: true },
    postalCode: { type: DataTypes.STRING(10), allowNull: true },
    country: { type: DataTypes.STRING(60), allowNull: false, defaultValue: "India" },
    createdBy: { type: DataTypes.STRING, allowNull: true },
  },
  {
    timestamps: true,
    tableName: "lead_addresses",
  }
);
Lead.belongsTo(LeadAddress, { foreignKey: "address_id", as: "address" });

const LeadFollowUp = sequelize.define(
  "LeadFollowUp",
  {
    app_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    lead_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    nextFollowUpTime: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    remark: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    username: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    empName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("Pending", "In Progress", "Completed", "Closed"),
      defaultValue: "Pending",
      allowNull: false,
    },
  },
  {
    timestamps: true,
    tableName: "lead_followups",
  }
);
// LeadFollowUp.sync()

const LeadInteraction = sequelize.define(
  "LeadInteraction",
  {
    app_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    lead_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    interaction_type: {
      type: DataTypes.ENUM("phone", "email", "meeting", "site-visit"),
      allowNull: false,
    },
    interaction_date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    outcome: {
      type: DataTypes.ENUM("Positive", "Neutral", "Negative"),
      allowNull: false,
    },
    username: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    empName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  },
  {
    tableName: "lead_interactions",
    timestamps: true,
  }
);
// LeadInteraction.sync()

const LeadTeamAssignment = sequelize.define(
  "LeadTeamAssignment",
  {
    app_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    lead_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    team_member_username: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    team_member_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    role: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  },
  {
    timestamps: true,
    tableName: "lead_team_assignments",
  }
);
// LeadTeamAssignment.sync()

const LeadQuotation = sequelize.define(
  "LeadQuotation",
  {
    app_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    lead_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    details: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("Accepted", "Not Accepted"),
      allowNull: false,
      defaultValue: "Not Accepted",
    },
    sentBy: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  },
  {
    timestamps: true,
    tableName: "lead_quotation",
  }
);
// LeadQuotation.sync({alter:true})

const Address = sequelize.define(
  "Address",
  {
    app_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    label: {
      type: DataTypes.STRING, // e.g. "Head Office", "Hotel Taj - Banquet Hall"
      allowNull: true,
    },
    addressType: {
      type: DataTypes.ENUM("venue", "office", "billing", "shipping", "residence", "other"),
      allowNull: false,
      defaultValue: "other",
    },
    address: {
      type: DataTypes.TEXT, // full street address in one field
      allowNull: false,
    },
    landmark: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    city: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    state: {
      type: DataTypes.STRING(5), // state code like 'KA', 'DL' (same as leads / hotels)
      allowNull: false,
    },
    postalCode: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    country: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "India",
    },
    latitude: {
      type: DataTypes.DECIMAL(10, 7), // optional, for maps
      allowNull: true,
    },
    longitude: {
      type: DataTypes.DECIMAL(10, 7),
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("Active", "Inactive"),
      defaultValue: "Active",
      allowNull: false,
    },
    createdBy: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    // Not stored: one-line address for lists, PDFs, mails
    fullAddress: {
      type: DataTypes.VIRTUAL,
      get() {
        return [this.address, this.landmark, this.city, this.state, this.postalCode, this.country]
          .filter(Boolean)
          .join(", ");
      },
    },
  },
  {
    timestamps: true,
    tableName: "addresses",
    indexes: [
      { fields: ["app_id"], name: "idx_addr_app" },
      { fields: ["app_id", "state", "city"], name: "idx_addr_location" },
    ],
  }
);
// Address.sync()
export {
  SalesTeam,
  Lead,
  LeadAddress,
  LeadFollowUp,
  LeadInteraction,
  LeadTeamAssignment,
  LeadQuotation,
  Address,
};
