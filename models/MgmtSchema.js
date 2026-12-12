
import { DataTypes, Sequelize } from "sequelize";
import { sequelize } from "../db.js";

const Hotel = sequelize.define('Hotel', {
  app_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  hotelName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  state: {
    type: DataTypes.STRING(5), // Assuming state codes like 'AN', 'KA'
    allowNull: false,
  },
  city: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  location: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  starCategory: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 1,
      max: 5,
    },
  },
  totalRooms: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  eventVenue: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  usp: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  roomTypes: {
    type: DataTypes.JSON, // Stores array of objects
    allowNull: false,
  },
  contacts: {
    type: DataTypes.JSON, // Stores array of objects
    allowNull: false,
  },
  hotelImage: {
    type: DataTypes.STRING,
  },
  status: {
    type: DataTypes.BOOLEAN,
    defaultValue: 1
  }
},
  {
    timestamps: true,
    alter: true,
    tableName: "hotels",
  }
);

const Vendor = sequelize.define('Vendor', {
  app_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  vendorName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  contactPerson: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  phoneNumber: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  state: {
    type: DataTypes.STRING(5),
    allowNull: false,
  },
  city: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  vendorType: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  contacts: {
    type: DataTypes.JSON, // Stores multiple contact persons [{ poc: 'John', pocName: 'Doe', contact: '1234567890' }]
    allowNull: true,
  },
  services: {
    type: DataTypes.JSON, // Stores service details [{ serviceName: 'Service A', avgRent: 500, serviceDetails: 'Details' }]
    allowNull: true,
  },
  vendorRating: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: { min: 1, max: 5 }
  },
  vendorPortfolio: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  vendorStatus: {
    type: DataTypes.ENUM('Active', 'Inactive', 'Blacklisted'),
    defaultValue: 'Active',
    allowNull: false,
  },
  vendorNotes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  nationalService: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  accNumber: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  accType: {
    type: DataTypes.ENUM('', 'GST', 'NON-GST'),
    allowNull: true,
  },
  gstNumber: {
    type: DataTypes.STRING,
    allowNull: true,
  }
}, {
  timestamps: true,
  tableName: "vendors",
});


// ================= WhatsApp Bulk (Authkey) =================

// MariaDB returns JSON columns as strings; this getter always gives an object/array
const jsonField = (name, allowNull = true) => ({
  type: DataTypes.JSON,
  allowNull,
  get() {
    const v = this.getDataValue(name);
    return typeof v === "string" ? JSON.parse(v) : v;
  },
});

const WaTemplate = sequelize.define('WaTemplate', {
  app_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  wid: {
    type: DataTypes.STRING(32), // Authkey template ID
    allowNull: false,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  category: {
    type: DataTypes.ENUM('Marketing', 'Utility', 'Authentication'),
    allowNull: false,
    defaultValue: 'Marketing',
  },
  type: {
    type: DataTypes.ENUM('text', 'media'),
    allowNull: false,
    defaultValue: 'text',
  },
  headerFormat: {
    type: DataTypes.ENUM('image', 'video', 'document'), // only for media templates
    allowNull: true,
  },
  headerUrl: {
    type: DataTypes.STRING(1024), // default media URL (https)
    allowNull: true,
  },
  language: {
    type: DataTypes.STRING(40),
    allowNull: false,
    defaultValue: 'English',
  },
  status: {
    type: DataTypes.ENUM('Approved', 'Pending', 'Rejected'),
    allowNull: false,
    defaultValue: 'Pending',
  },
  body: {
    type: DataTypes.TEXT, // max 1024 chars, {{1}}.. variables
    allowNull: false,
  },
  footer: {
    type: DataTypes.STRING(60),
    allowNull: true,
  },
  buttons: jsonField('buttons'), // [{ kind: 'call'|'url'|'quick_reply', text, value }]
  createdBy: {
    type: DataTypes.STRING,
    allowNull: true,
  },
}, {
  timestamps: true,
  tableName: "wa_templates",
  indexes: [{ unique: true, fields: ['app_id', 'wid'], name: 'uq_wa_tpl' }],
});

const WaCampaign = sequelize.define('WaCampaign', {
  app_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  wid: {
    type: DataTypes.STRING(32),
    allowNull: false,
  },
  templateName: {
    type: DataTypes.STRING, // snapshot at send time
    allowNull: false,
  },
  type: {
    type: DataTypes.ENUM('text', 'media'),
    allowNull: false,
  },
  headerUrl: {
    type: DataTypes.STRING(1024),
    allowNull: true,
  },
  delayMs: {
    type: DataTypes.INTEGER, // gap between two messages; 0 = batches of BATCH_SIZE (sql/wa_campaign_delay.sql)
    allowNull: false,
    defaultValue: 0,
  },
  total: {
    type: DataTypes.INTEGER, // all recipients incl. skipped
    allowNull: false,
    defaultValue: 0,
  },
  status: {
    type: DataTypes.ENUM('running', 'completed'),
    allowNull: false,
    defaultValue: 'running',
  },
  createdBy: {
    type: DataTypes.STRING,
    allowNull: true,
  },
}, {
  timestamps: true,
  tableName: "wa_campaigns",
  indexes: [{ fields: ['app_id'], name: 'idx_wa_camp' }],
});

const WaCampaignRecipient = sequelize.define('WaCampaignRecipient', {
  app_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  campaignId: {
    type: DataTypes.INTEGER,
    field: 'campaign_id',
    allowNull: false,
  },
  clientId: {
    type: DataTypes.INTEGER, // NULL when numbers were uploaded
    field: 'client_id',
    allowNull: true,
  },
  clientName: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  mobile: {
    type: DataTypes.STRING(40),
    allowNull: true,
  },
  bodyValues: jsonField('bodyValues'), // { "1": "Rahul", "2": "50%" }
  status: {
    type: DataTypes.ENUM('queued', 'sending', 'sent', 'delivered', 'read', 'failed', 'skipped'),
    allowNull: false,
    defaultValue: 'queued',
  },
  claimToken: {
    type: DataTypes.STRING(36), // batch lock (UUID)
    allowNull: true,
  },
  error: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  sentAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  timestamps: true,
  tableName: "wa_campaign_recipients",
  indexes: [
    { fields: ['campaign_id', 'status'], name: 'idx_wa_rec' },
    { fields: ['claimToken'], name: 'idx_wa_claim' },
    { fields: ['app_id', 'campaign_id'], name: 'idx_wa_rec_app' },
  ],
});

// Deleting a campaign deletes its recipients
WaCampaign.hasMany(WaCampaignRecipient, { foreignKey: 'campaignId', onDelete: 'CASCADE' });
WaCampaignRecipient.belongsTo(WaCampaign, { foreignKey: 'campaignId' });


// Vendor.sync({alter:true})
// Hotel.sync()
export { Hotel, Vendor, WaTemplate, WaCampaign, WaCampaignRecipient };