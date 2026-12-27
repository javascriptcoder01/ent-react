// Place in: backend models/StockSchema.js
// Stock module tables: inventory items, suppliers, manufacturers and the activity log.
// Tables are created from sql/stock_tables.sql. The sync() lines are commented out on purpose.
import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";

// Inventory item (Oil Seal, V-Belt ...). price is shown to and changed by Admin only (checked in the controller)
const StockInventory = sequelize.define(
    "StockInventory",
    {
        app_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        sku: {
            type: DataTypes.STRING(60), // Item Code / Part No.
            allowNull: false,
        },
        name: {
            type: DataTypes.STRING(150),
            allowNull: false,
        },
        category: {
            type: DataTypes.STRING(30), // allowed values: utils/stock.js
            allowNull: false,
        },
        size: {
            type: DataTypes.STRING(100),
            allowNull: false,
        },
        spec: {
            type: DataTypes.STRING(30), // Material: NBR, Viton, Silicon
            allowNull: true,
        },
        unit: {
            type: DataTypes.STRING(20),
            allowNull: false,
        },
        qty: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },
        reorder: {
            type: DataTypes.INTEGER, // Low Stock Alert At
            allowNull: false,
            defaultValue: 0,
        },
        price: {
            type: DataTypes.DECIMAL(12, 2),
            allowNull: false,
            defaultValue: 0,
        },
        rack: {
            type: DataTypes.STRING(50),
            allowNull: true,
        },
        createdBy: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },
        updatedBy: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },
    },
    {
        timestamps: true,
        paranoid: true, // delete = soft delete (deletedAt), so old orders can still show the name
        tableName: "stock_inventory",
        indexes: [{ fields: ["app_id", "sku"] }, { fields: ["app_id", "category"] }],
    }
);
// StockInventory.sync({ alter: true });

// Suppliers and Manufacturers share the same columns (a function, so each model gets its own copy)
const partyColumns = () => ({
    app_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    name: {
        type: DataTypes.STRING(150),
        allowNull: false,
    },
    contactPerson: {
        type: DataTypes.STRING(100),
        allowNull: true,
    },
    contact: {
        type: DataTypes.STRING(20),
        allowNull: false,
    },
    email: {
        type: DataTypes.STRING(150),
        allowNull: false,
    },
    address: {
        type: DataTypes.STRING(255),
        allowNull: false,
    },
    gst: {
        type: DataTypes.STRING(15),
        allowNull: true,
    },
    category: {
        type: DataTypes.STRING(30), // Product Supplied / Manufactured
        allowNull: false,
    },
    leadDays: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    paymentTerms: {
        type: DataTypes.STRING(30),
        allowNull: true,
    },
    status: {
        type: DataTypes.STRING(10), // Active | Inactive
        allowNull: false,
        defaultValue: "Active",
    },
    createdBy: {
        type: DataTypes.STRING(100),
        allowNull: true,
    },
    updatedBy: {
        type: DataTypes.STRING(100),
        allowNull: true,
    },
});

const StockSupplier = sequelize.define(
    "StockSupplier",
    partyColumns(),
    {
        timestamps: true,
        paranoid: true,
        tableName: "stock_suppliers",
        indexes: [{ fields: ["app_id", "name"] }],
    }
);
// StockSupplier.sync({ alter: true });

const StockManufacturer = sequelize.define(
    "StockManufacturer",
    {
        ...partyColumns(),
        moq: {
            type: DataTypes.INTEGER, // Minimum Order Qty
            allowNull: true,
        },
    },
    {
        timestamps: true,
        paranoid: true,
        tableName: "stock_manufacturers",
        indexes: [{ fields: ["app_id", "name"] }],
    }
);
// StockManufacturer.sync({ alter: true });

// Activity log: who did what (Created / Updated / Deleted, later Ordered / Received / Delivered ...)
const StockLog = sequelize.define(
    "StockLog",
    {
        app_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        module: {
            type: DataTypes.STRING(40), // Inventory, Suppliers, Manufacturers, ...
            allowNull: false,
        },
        action: {
            type: DataTypes.STRING(20),
            allowNull: false,
        },
        recordId: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        details: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        doneBy: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },
    },
    {
        timestamps: true,
        updatedAt: false, // a log row is never edited
        tableName: "stock_logs",
        indexes: [{ fields: ["app_id", "createdAt"] }],
    }
);
// StockLog.sync({ alter: true });

export { StockInventory, StockSupplier, StockManufacturer, StockLog };








// // Place in: backend models/StockSchema.js

// import { DataTypes } from "sequelize";
// import { sequelize } from "../db.js";

// // Inventory item (Oil Seal, V-Belt ...). price is shown to and changed by Admin only (checked in the controller)
// const StockInventory = sequelize.define(
//     "StockInventory",
//     {
//         app_id: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         sku: {
//             type: DataTypes.STRING(60), // Item Code / Part No.
//             allowNull: false,
//         },
//         name: {
//             type: DataTypes.STRING(150),
//             allowNull: false,
//         },
//         category: {
//             type: DataTypes.STRING(30), // allowed values: utils/stock.js
//             allowNull: false,
//         },
//         size: {
//             type: DataTypes.STRING(100),
//             allowNull: false,
//         },
//         spec: {
//             type: DataTypes.STRING(30), // Material: NBR, Viton, Silicon
//             allowNull: true,
//         },
//         unit: {
//             type: DataTypes.STRING(20),
//             allowNull: false,
//         },
//         qty: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//             defaultValue: 0,
//         },
//         reorder: {
//             type: DataTypes.INTEGER, // Low Stock Alert At
//             allowNull: false,
//             defaultValue: 0,
//         },
//         price: {
//             type: DataTypes.DECIMAL(12, 2),
//             allowNull: false,
//             defaultValue: 0,
//         },
//         rack: {
//             type: DataTypes.STRING(50),
//             allowNull: true,
//         },
//         createdBy: {
//             type: DataTypes.STRING(100),
//             allowNull: true,
//         },
//         updatedBy: {
//             type: DataTypes.STRING(100),
//             allowNull: true,
//         },
//     },
//     {
//         timestamps: true,
//         paranoid: true, // delete = soft delete (deletedAt), so old orders can still show the name
//         tableName: "stock_inventory",
//         indexes: [{ fields: ["app_id", "sku"] }, { fields: ["app_id", "category"] }],
//     }
// );
// // StockInventory.sync({ alter: true });

// // Suppliers and Manufacturers share the same columns (a function, so each model gets its own copy)
// const partyColumns = () => ({
//     app_id: {
//         type: DataTypes.INTEGER,
//         allowNull: false,
//     },
//     name: {
//         type: DataTypes.STRING(150),
//         allowNull: false,
//     },
//     contactPerson: {
//         type: DataTypes.STRING(100),
//         allowNull: true,
//     },
//     contact: {
//         type: DataTypes.STRING(20),
//         allowNull: false,
//     },
//     email: {
//         type: DataTypes.STRING(150),
//         allowNull: false,
//     },
//     address: {
//         type: DataTypes.STRING(255),
//         allowNull: false,
//     },
//     gst: {
//         type: DataTypes.STRING(15),
//         allowNull: true,
//     },
//     category: {
//         type: DataTypes.STRING(30), // Product Supplied / Manufactured
//         allowNull: false,
//     },
//     leadDays: {
//         type: DataTypes.INTEGER,
//         allowNull: true,
//     },
//     paymentTerms: {
//         type: DataTypes.STRING(30),
//         allowNull: true,
//     },
//     status: {
//         type: DataTypes.STRING(10), // Active | Inactive
//         allowNull: false,
//         defaultValue: "Active",
//     },
//     createdBy: {
//         type: DataTypes.STRING(100),
//         allowNull: true,
//     },
//     updatedBy: {
//         type: DataTypes.STRING(100),
//         allowNull: true,
//     },
// });

// const StockSupplier = sequelize.define(
//     "StockSupplier",
//     partyColumns(),
//     {
//         timestamps: true,
//         paranoid: true,
//         tableName: "stock_suppliers",
//         indexes: [{ fields: ["app_id", "name"] }],
//     }
// );
// // StockSupplier.sync({ alter: true });

// const StockManufacturer = sequelize.define(
//     "StockManufacturer",
//     {
//         ...partyColumns(),
//         moq: {
//             type: DataTypes.INTEGER, // Minimum Order Qty
//             allowNull: true,
//         },
//     },
//     {
//         timestamps: true,
//         paranoid: true,
//         tableName: "stock_manufacturers",
//         indexes: [{ fields: ["app_id", "name"] }],
//     }
// );
// // StockManufacturer.sync({ alter: true });

// // Activity log: who did what (Created / Updated / Deleted, later Ordered / Received / Delivered ...)
// const StockLog = sequelize.define(
//     "StockLog",
//     {
//         app_id: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         module: {
//             type: DataTypes.STRING(40), // Inventory, Suppliers, Manufacturers, ...
//             allowNull: false,
//         },
//         action: {
//             type: DataTypes.STRING(20),
//             allowNull: false,
//         },
//         recordId: {
//             type: DataTypes.INTEGER,
//             allowNull: true,
//         },
//         details: {
//             type: DataTypes.TEXT,
//             allowNull: true,
//         },
//         doneBy: {
//             type: DataTypes.STRING(100),
//             allowNull: true,
//         },
//     },
//     {
//         timestamps: true,
//         updatedAt: false, // a log row is never edited
//         tableName: "stock_logs",
//         indexes: [{ fields: ["app_id", "createdAt"] }],
//     }
// );
// // StockLog.sync({ alter: true });

// // ---------- Orders ----------
// // Supplier and Manufacturer orders share one table (partyType = "supplier" | "manufacturer").
// // orderNo is the number shown on screen (1, 2, 3 ... per app and per type); id is the row id used by the API.
// // partyName / productName / unit / price are a snapshot taken when the order is made.
// const StockPurchaseOrder = sequelize.define(
//     "StockPurchaseOrder",
//     {
//         app_id: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         partyType: {
//             type: DataTypes.STRING(15),
//             allowNull: false,
//         },
//         orderNo: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         partyId: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         partyName: {
//             type: DataTypes.STRING(150),
//             allowNull: false,
//         },
//         productId: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         productName: {
//             type: DataTypes.STRING(150),
//             allowNull: false,
//         },
//         unit: {
//             type: DataTypes.STRING(20),
//             allowNull: false,
//         },
//         qty: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         received: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//             defaultValue: 0,
//         },
//         expectedDate: {
//             type: DataTypes.DATEONLY, // Required By
//             allowNull: true,
//         },
//         notes: {
//             type: DataTypes.TEXT,
//             allowNull: true,
//         },
//         status: {
//             type: DataTypes.STRING(20), // Ordered | Partially Received | Received | Cancelled
//             allowNull: false,
//             defaultValue: "Ordered",
//         },
//         price: {
//             type: DataTypes.DECIMAL(12, 2), // per pack, Admin only
//             allowNull: false,
//             defaultValue: 0,
//         },
//         priceUnit: {
//             type: DataTypes.STRING(20),
//             allowNull: true,
//         },
//         packSize: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//             defaultValue: 1,
//         },
//         requestedBy: {
//             type: DataTypes.STRING(100),
//             allowNull: true,
//         },
//         updatedBy: {
//             type: DataTypes.STRING(100),
//             allowNull: true,
//         },
//     },
//     {
//         timestamps: true,
//         tableName: "stock_purchase_orders",
//         indexes: [
//             { unique: true, fields: ["app_id", "partyType", "orderNo"] },
//             { fields: ["app_id", "productId", "status"] },
//             { fields: ["app_id", "partyType", "partyId", "status"] },
//         ],
//     }
// );
// // StockPurchaseOrder.sync({ alter: true });

// // One row per delivery received against a Supplier / Manufacturer order
// const StockPurchaseReceipt = sequelize.define(
//     "StockPurchaseReceipt",
//     {
//         app_id: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         orderId: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         qty: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         receivedDate: {
//             type: DataTypes.DATEONLY,
//             allowNull: false,
//         },
//         receivedBy: {
//             type: DataTypes.STRING(100),
//             allowNull: true,
//         },
//     },
//     {
//         timestamps: true,
//         updatedAt: false,
//         tableName: "stock_purchase_receipts",
//         indexes: [{ fields: ["orderId"] }],
//     }
// );
// // StockPurchaseReceipt.sync({ alter: true });

// const StockClientOrder = sequelize.define(
//     "StockClientOrder",
//     {
//         app_id: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         orderNo: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         client: {
//             type: DataTypes.STRING(150),
//             allowNull: false,
//         },
//         company: {
//             type: DataTypes.STRING(150),
//             allowNull: true,
//         },
//         gstNo: {
//             type: DataTypes.STRING(15),
//             allowNull: true,
//         },
//         contact: {
//             type: DataTypes.STRING(20),
//             allowNull: false,
//         },
//         enquiryRef: {
//             type: DataTypes.STRING(30), // Lead Source: IndiaMART, Just Dial, Website, Reference
//             allowNull: true,
//         },
//         productId: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         productName: {
//             type: DataTypes.STRING(150),
//             allowNull: false,
//         },
//         unit: {
//             type: DataTypes.STRING(20),
//             allowNull: false,
//         },
//         qty: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         delivered: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//             defaultValue: 0,
//         },
//         dueDate: {
//             type: DataTypes.DATEONLY,
//             allowNull: false,
//         },
//         status: {
//             type: DataTypes.STRING(20), // Open | Partially Delivered | Delivered | Cancelled
//             allowNull: false,
//             defaultValue: "Open",
//         },
//         createdBy: {
//             type: DataTypes.STRING(100),
//             allowNull: true,
//         },
//         updatedBy: {
//             type: DataTypes.STRING(100),
//             allowNull: true,
//         },
//     },
//     {
//         timestamps: true,
//         tableName: "stock_client_orders",
//         indexes: [
//             { unique: true, fields: ["app_id", "orderNo"] },
//             { fields: ["app_id", "productId", "status"] },
//         ],
//     }
// );
// // StockClientOrder.sync({ alter: true });

// const StockClientDelivery = sequelize.define(
//     "StockClientDelivery",
//     {
//         app_id: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         orderId: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         qty: {
//             type: DataTypes.INTEGER,
//             allowNull: false,
//         },
//         deliveredDate: {
//             type: DataTypes.DATEONLY,
//             allowNull: false,
//         },
//         deliveredBy: {
//             type: DataTypes.STRING(100),
//             allowNull: true,
//         },
//     },
//     {
//         timestamps: true,
//         updatedAt: false,
//         tableName: "stock_client_deliveries",
//         indexes: [{ fields: ["orderId"] }],
//     }
// );
// // StockClientDelivery.sync({ alter: true });

// export {
//     StockInventory,
//     StockSupplier,
//     StockManufacturer,
//     StockLog,
//     StockPurchaseOrder,
//     StockPurchaseReceipt,
//     StockClientOrder,
//     StockClientDelivery,
// };