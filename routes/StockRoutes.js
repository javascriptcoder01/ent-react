// Place in: backend routes/StockRoutes.js
import express from "express";
var router = express.Router();
import {
    getInventory,
    saveInventory,
    deleteInventory,
    getSuppliers,
    saveSupplier,
    deleteSupplier,
    getManufacturers,
    saveManufacturer,
    deleteManufacturer,
    getStockLogs,
} from "../controllers/StockCtrl.js";

// ---------- Inventory ----------
router.get("/inventory", getInventory);
router.post("/inventory", saveInventory); // create, or update when the body has an id
router.delete("/inventory/:id", deleteInventory);

// ---------- Suppliers ----------
router.get("/suppliers", getSuppliers);
router.post("/suppliers", saveSupplier);
router.delete("/suppliers/:id", deleteSupplier);

// ---------- Manufacturers ----------
router.get("/manufacturers", getManufacturers);
router.post("/manufacturers", saveManufacturer);
router.delete("/manufacturers/:id", deleteManufacturer);

// ---------- Activity log ----------
router.get("/logs", getStockLogs);

export { router };





// import express from "express";
// var router = express.Router();
// import {
//     getInventory,
//     saveInventory,
//     deleteInventory,
//     getSuppliers,
//     saveSupplier,
//     deleteSupplier,
//     getManufacturers,
//     saveManufacturer,
//     deleteManufacturer,
//     getSupplierOrders,
//     createSupplierOrder,
//     updateSupplierOrder,
//     cancelSupplierOrder,
//     receiveSupplierOrder,
//     getManufacturerOrders,
//     createManufacturerOrder,
//     updateManufacturerOrder,
//     cancelManufacturerOrder,
//     receiveManufacturerOrder,
//     getClientOrders,
//     createClientOrder,
//     updateClientOrder,
//     deliverClientOrder,
//     cancelClientOrder,
//     getStockLogs,
// } from "../controllers/StockCtrl.js";

// // ---------- Inventory ----------
// router.get("/inventory", getInventory);
// router.post("/inventory", saveInventory); // create, or update when the body has an id
// router.delete("/inventory/:id", deleteInventory);

// // ---------- Suppliers ----------
// router.get("/suppliers", getSuppliers);
// router.post("/suppliers", saveSupplier);
// router.delete("/suppliers/:id", deleteSupplier);

// // ---------- Manufacturers ----------
// router.get("/manufacturers", getManufacturers);
// router.post("/manufacturers", saveManufacturer);
// router.delete("/manufacturers/:id", deleteManufacturer);

// // ---------- Supplier orders ----------
// router.get("/supplier-orders", getSupplierOrders);
// router.post("/supplier-orders", createSupplierOrder);
// router.put("/supplier-orders/:id", updateSupplierOrder); // Admin
// router.post("/supplier-orders/:id/cancel", cancelSupplierOrder); // Admin
// router.post("/supplier-orders/:id/receive", receiveSupplierOrder); // adds to Inventory

// // ---------- Manufacturer orders ----------
// router.get("/manufacturer-orders", getManufacturerOrders);
// router.post("/manufacturer-orders", createManufacturerOrder);
// router.put("/manufacturer-orders/:id", updateManufacturerOrder); // Admin
// router.post("/manufacturer-orders/:id/cancel", cancelManufacturerOrder); // Admin
// router.post("/manufacturer-orders/:id/receive", receiveManufacturerOrder); // adds to Inventory

// // ---------- Client orders ----------
// router.get("/client-orders", getClientOrders);
// router.post("/client-orders", createClientOrder);
// router.put("/client-orders/:id", updateClientOrder); // Admin
// router.post("/client-orders/:id/deliver", deliverClientOrder); // reduces Inventory
// router.post("/client-orders/:id/cancel", cancelClientOrder);

// // ---------- Activity log ----------
// router.get("/logs", getStockLogs);

// export { router };