// Place in: backend controllers/StockCtrl.js
// Stock module: Inventory, Suppliers, Manufacturers (CRUD) and the activity log.
// Orders (supplier / manufacturer / client) come in the next phase.
import { Op } from "sequelize";
import { sequelize } from "../db.js";
import { StockInventory, StockSupplier, StockManufacturer, StockLog } from "../models/StockSchema.js";
import {
    canManage,
    canRead,
    canViewLogs,
    describeChanges,
    getAccess,
    toInventory,
    toLog,
    toParty,
    validateInventory,
    validateParty,
} from "../utils/stock.js";

// One entry per resource. The handlers below are shared, so the three modules behave the same way.
const RESOURCES = {
    inventory: {
        Model: StockInventory,
        label: "Inventory",
        noun: "Item",
        validate: (body, ctx) => validateInventory(body, ctx),
        serialize: (row, access) => toInventory(row, access.isAdmin),
        duplicateWhere: (data) => ({ sku: data.sku }),
        duplicateMessage: "An item with this Item Code already exists.",
        // Phase 2 (Orders): return how many open orders use this record
        openOrders: async () => 0,
    },
    suppliers: {
        Model: StockSupplier,
        label: "Suppliers",
        noun: "Supplier",
        validate: (body) => validateParty(body, "supplier"),
        serialize: (row) => toParty(row),
        duplicateWhere: (data) => ({ name: data.name, contact: data.contact }),
        duplicateMessage: "A supplier with the same name and contact number already exists.",
        openOrders: async () => 0,
    },
    manufacturers: {
        Model: StockManufacturer,
        label: "Manufacturers",
        noun: "Manufacturer",
        validate: (body) => validateParty(body, "manufacturer"),
        serialize: (row) => toParty(row),
        duplicateWhere: (data) => ({ name: data.name, contact: data.contact }),
        duplicateMessage: "A manufacturer with the same name and contact number already exists.",
        openOrders: async () => 0,
    },
};

const actor = (req) => req.user.name || req.user.username;

// Checks login + permission. Returns { appId, access }, or sends the error and returns null.
const authorize = async (req, res, check, deniedMessage = "You do not have permission to do this.") => {
    const appId = req.user?.app_id;
    if (!appId) {
        res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
        return null;
    }
    const access = await getAccess(req);
    if (!check(access)) {
        res.status(403).json({ success: false, message: deniedMessage });
        return null;
    }
    return { appId, access };
};

const writeLog = (transaction, req, module, action, recordId, details) =>
    StockLog.create(
        { app_id: req.user.app_id, module, action, recordId, details, doneBy: actor(req) },
        { transaction }
    );

const serverError = (res, label, error) => {
    console.error(`Error in ${label}:`, error);
    return res.status(500).json({ success: false, message: "Internal server error", error: error.message });
};

/* ---------- Shared handlers ---------- */
const listHandler = (key) => async (req, res) => {
    try {
        const cfg = RESOURCES[key];
        const ctx = await authorize(req, res, (a) => canRead(a, key));
        if (!ctx) return;

        const rows = await cfg.Model.findAll({
            where: { app_id: ctx.appId },
            order: [["createdAt", "DESC"]],
        });

        return res.status(200).json({
            success: true,
            [key]: rows.map((row) => cfg.serialize(row, ctx.access)),
            isAdmin: ctx.access.isAdmin,
            canManage: canManage(ctx.access, key),
        });
    } catch (error) {
        return serverError(res, `get ${key}`, error);
    }
};

// Create (no id) or update (id in the body), like saveClient
const saveHandler = (key) => async (req, res) => {
    try {
        const cfg = RESOURCES[key];
        const ctx = await authorize(req, res, (a) => canManage(a, key));
        if (!ctx) return;
        const { appId, access } = ctx;

        const id = req.body?.id ? Number(req.body.id) : null;
        if (req.body?.id && !Number.isInteger(id)) {
            return res.status(400).json({ success: false, message: "Invalid id" });
        }
        const existing = id ? await cfg.Model.findOne({ where: { id, app_id: appId } }) : null;
        if (id && !existing) {
            return res.status(404).json({ success: false, message: `${cfg.noun} not found` });
        }

        const { data, error } = cfg.validate(req.body ?? {}, { isAdmin: access.isAdmin, existing });
        if (error) return res.status(400).json({ success: false, message: error });

        const duplicate = await cfg.Model.findOne({
            where: { app_id: appId, ...cfg.duplicateWhere(data), ...(id ? { id: { [Op.ne]: id } } : {}) },
            attributes: ["id"],
        });
        if (duplicate) return res.status(400).json({ success: false, message: cfg.duplicateMessage });

        const username = req.user.username;
        let saved;
        await sequelize.transaction(async (transaction) => {
            if (existing) {
                const before = { ...existing.get({ plain: true }) }; // a copy: update() changes the original
                saved = await existing.update({ ...data, updatedBy: username }, { transaction });
                await writeLog(transaction, req, cfg.label, "Updated", saved.id, `${saved.name}. ${describeChanges(before, data) || "No changes"}`);
            } else {
                saved = await cfg.Model.create({ ...data, app_id: appId, createdBy: username, updatedBy: username }, { transaction });
                await writeLog(transaction, req, cfg.label, "Created", saved.id, saved.name);
            }
        });

        return res.status(200).json({
            success: true,
            message: id ? `${cfg.noun} updated successfully` : `${cfg.noun} created successfully`,
            record: cfg.serialize(saved, access),
        });
    } catch (error) {
        return serverError(res, `save ${key}`, error);
    }
};

// Admin only. The row is soft deleted (deletedAt).
const deleteHandler = (key) => async (req, res) => {
    try {
        const cfg = RESOURCES[key];
        const ctx = await authorize(req, res, (a) => a.isAdmin, `Only an administrator can delete this ${cfg.noun.toLowerCase()}.`);
        if (!ctx) return;

        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ success: false, message: "Invalid id" });
        }
        const row = await cfg.Model.findOne({ where: { id, app_id: ctx.appId } });
        if (!row) return res.status(404).json({ success: false, message: `${cfg.noun} not found` });

        const open = await cfg.openOrders(id, ctx.appId);
        if (open > 0) {
            return res.status(409).json({ success: false, message: `It has ${open} open order(s). Close them first.` });
        }

        await sequelize.transaction(async (transaction) => {
            await row.destroy({ transaction });
            await writeLog(transaction, req, cfg.label, "Deleted", id, row.name);
        });

        return res.status(200).json({ success: true, message: `${cfg.noun} deleted successfully` });
    } catch (error) {
        return serverError(res, `delete ${key}`, error);
    }
};

/* ---------- Inventory ---------- */
export const getInventory = listHandler("inventory");
export const saveInventory = saveHandler("inventory");
export const deleteInventory = deleteHandler("inventory");

/* ---------- Suppliers ---------- */
export const getSuppliers = listHandler("suppliers");
export const saveSupplier = saveHandler("suppliers");
export const deleteSupplier = deleteHandler("suppliers");

/* ---------- Manufacturers ---------- */
export const getManufacturers = listHandler("manufacturers");
export const saveManufacturer = saveHandler("manufacturers");
export const deleteManufacturer = deleteHandler("manufacturers");

/* ---------- Activity log ---------- */
// Latest first. ?limit= (default 200, max 1000) and ?module= (Inventory, Suppliers, ...)
export const getStockLogs = async (req, res) => {
    try {
        const ctx = await authorize(req, res, canViewLogs);
        if (!ctx) return;

        const limit = Math.min(Math.max(1, Number(req.query.limit) || 200), 1000);
        const where = { app_id: ctx.appId };
        if (req.query.module) where.module = String(req.query.module);

        const rows = await StockLog.findAll({ where, order: [["createdAt", "DESC"], ["id", "DESC"]], limit });
        return res.status(200).json({ success: true, logs: rows.map(toLog) });
    } catch (error) {
        return serverError(res, "get stock logs", error);
    }
};













// import { Op } from "sequelize";
// import { sequelize } from "../db.js";
// import {
//     StockInventory,
//     StockSupplier,
//     StockManufacturer,
//     StockLog,
//     StockPurchaseOrder,
//     StockPurchaseReceipt,
//     StockClientOrder,
//     StockClientDelivery,
// } from "../models/StockSchema.js";
// import {
//     HttpError,
//     OPEN_CLIENT,
//     OPEN_PURCHASE,
//     canManage,
//     canManageOrders,
//     canRead,
//     canViewLogs,
//     describeChanges,
//     getAccess,
//     toClientOrder,
//     toInventory,
//     toLog,
//     toParty,
//     toPurchaseOrder,
//     validateClientOrder,
//     validateInventory,
//     validateMovement,
//     validateParty,
//     validatePurchaseCreate,
//     validatePurchaseUpdate,
// } from "../utils/stock.js";

// const actor = (req) => req.user.name || req.user.username;

// // Checks login + permission. Returns { appId, access }, or sends the error and returns null.
// const authorize = async (req, res, check, deniedMessage = "You do not have permission to do this.") => {
//     const appId = req.user?.app_id;
//     if (!appId) {
//         res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
//         return null;
//     }
//     const access = await getAccess(req);
//     if (!check(access)) {
//         res.status(403).json({ success: false, message: deniedMessage });
//         return null;
//     }
//     return { appId, access };
// };

// const writeLog = (transaction, req, module, action, recordId, details) =>
//     StockLog.create(
//         { app_id: req.user.app_id, module, action, recordId, details, doneBy: actor(req) },
//         { transaction }
//     );

// const serverError = (res, label, error) => {
//     if (error instanceof HttpError) {
//         return res.status(error.status).json({ success: false, message: error.message });
//     }
//     console.error(`Error in ${label}:`, error);
//     return res.status(500).json({ success: false, message: "Internal server error", error: error.message });
// };

// const validId = (req, res) => {
//     const id = Number(req.params.id);
//     if (!Number.isInteger(id) || id < 1) {
//         res.status(400).json({ success: false, message: "Invalid id" });
//         return null;
//     }
//     return id;
// };

// /* =====================================================================
//    Inventory, Suppliers, Manufacturers
//    ===================================================================== */
// const countOpenPurchase = (where) =>
//     StockPurchaseOrder.count({ where: { ...where, status: { [Op.in]: OPEN_PURCHASE } } });

// // One entry per resource. The handlers below are shared, so the three modules behave the same way.
// const RESOURCES = {
//     inventory: {
//         Model: StockInventory,
//         label: "Inventory",
//         noun: "Item",
//         validate: (body, ctx) => validateInventory(body, ctx),
//         serialize: (row, access) => toInventory(row, access.isAdmin),
//         duplicateWhere: (data) => ({ sku: data.sku }),
//         duplicateMessage: "An item with this Item Code already exists.",
//         // An item with open orders cannot be deleted
//         openOrders: async (id, appId) =>
//             (await countOpenPurchase({ app_id: appId, productId: id })) +
//             (await StockClientOrder.count({ where: { app_id: appId, productId: id, status: { [Op.in]: OPEN_CLIENT } } })),
//     },
//     suppliers: {
//         Model: StockSupplier,
//         label: "Suppliers",
//         noun: "Supplier",
//         validate: (body) => validateParty(body, "supplier"),
//         serialize: (row) => toParty(row),
//         duplicateWhere: (data) => ({ name: data.name, contact: data.contact }),
//         duplicateMessage: "A supplier with the same name and contact number already exists.",
//         openOrders: (id, appId) => countOpenPurchase({ app_id: appId, partyType: "supplier", partyId: id }),
//     },
//     manufacturers: {
//         Model: StockManufacturer,
//         label: "Manufacturers",
//         noun: "Manufacturer",
//         validate: (body) => validateParty(body, "manufacturer"),
//         serialize: (row) => toParty(row),
//         duplicateWhere: (data) => ({ name: data.name, contact: data.contact }),
//         duplicateMessage: "A manufacturer with the same name and contact number already exists.",
//         openOrders: (id, appId) => countOpenPurchase({ app_id: appId, partyType: "manufacturer", partyId: id }),
//     },
// };

// const listHandler = (key) => async (req, res) => {
//     try {
//         const cfg = RESOURCES[key];
//         const ctx = await authorize(req, res, (a) => canRead(a, key));
//         if (!ctx) return;

//         const rows = await cfg.Model.findAll({
//             where: { app_id: ctx.appId },
//             order: [["createdAt", "DESC"]],
//         });

//         return res.status(200).json({
//             success: true,
//             [key]: rows.map((row) => cfg.serialize(row, ctx.access)),
//             isAdmin: ctx.access.isAdmin,
//             canManage: canManage(ctx.access, key),
//         });
//     } catch (error) {
//         return serverError(res, `get ${key}`, error);
//     }
// };

// // Create (no id) or update (id in the body), like saveClient
// const saveHandler = (key) => async (req, res) => {
//     try {
//         const cfg = RESOURCES[key];
//         const ctx = await authorize(req, res, (a) => canManage(a, key));
//         if (!ctx) return;
//         const { appId, access } = ctx;

//         const id = req.body?.id ? Number(req.body.id) : null;
//         if (req.body?.id && !Number.isInteger(id)) {
//             return res.status(400).json({ success: false, message: "Invalid id" });
//         }
//         const existing = id ? await cfg.Model.findOne({ where: { id, app_id: appId } }) : null;
//         if (id && !existing) {
//             return res.status(404).json({ success: false, message: `${cfg.noun} not found` });
//         }

//         const { data, error } = cfg.validate(req.body ?? {}, { isAdmin: access.isAdmin, existing });
//         if (error) return res.status(400).json({ success: false, message: error });

//         const duplicate = await cfg.Model.findOne({
//             where: { app_id: appId, ...cfg.duplicateWhere(data), ...(id ? { id: { [Op.ne]: id } } : {}) },
//             attributes: ["id"],
//         });
//         if (duplicate) return res.status(400).json({ success: false, message: cfg.duplicateMessage });

//         const username = req.user.username;
//         let saved;
//         await sequelize.transaction(async (transaction) => {
//             if (existing) {
//                 const before = { ...existing.get({ plain: true }) }; // a copy: update() changes the original
//                 saved = await existing.update({ ...data, updatedBy: username }, { transaction });
//                 await writeLog(transaction, req, cfg.label, "Updated", saved.id, `${saved.name}. ${describeChanges(before, data) || "No changes"}`);
//             } else {
//                 saved = await cfg.Model.create({ ...data, app_id: appId, createdBy: username, updatedBy: username }, { transaction });
//                 await writeLog(transaction, req, cfg.label, "Created", saved.id, saved.name);
//             }
//         });

//         return res.status(200).json({
//             success: true,
//             message: id ? `${cfg.noun} updated successfully` : `${cfg.noun} created successfully`,
//             record: cfg.serialize(saved, access),
//         });
//     } catch (error) {
//         return serverError(res, `save ${key}`, error);
//     }
// };

// // Admin only. The row is soft deleted (deletedAt).
// const deleteHandler = (key) => async (req, res) => {
//     try {
//         const cfg = RESOURCES[key];
//         const ctx = await authorize(req, res, (a) => a.isAdmin, `Only an administrator can delete this ${cfg.noun.toLowerCase()}.`);
//         if (!ctx) return;

//         const id = validId(req, res);
//         if (!id) return;
//         const row = await cfg.Model.findOne({ where: { id, app_id: ctx.appId } });
//         if (!row) return res.status(404).json({ success: false, message: `${cfg.noun} not found` });

//         const open = await cfg.openOrders(id, ctx.appId);
//         if (open > 0) {
//             return res.status(409).json({ success: false, message: `It has ${open} open order(s). Close them first.` });
//         }

//         await sequelize.transaction(async (transaction) => {
//             await row.destroy({ transaction });
//             await writeLog(transaction, req, cfg.label, "Deleted", id, row.name);
//         });

//         return res.status(200).json({ success: true, message: `${cfg.noun} deleted successfully` });
//     } catch (error) {
//         return serverError(res, `delete ${key}`, error);
//     }
// };

// /* ---------- Inventory ---------- */
// export const getInventory = listHandler("inventory");
// export const saveInventory = saveHandler("inventory");
// export const deleteInventory = deleteHandler("inventory");

// /* ---------- Suppliers ---------- */
// export const getSuppliers = listHandler("suppliers");
// export const saveSupplier = saveHandler("suppliers");
// export const deleteSupplier = deleteHandler("suppliers");

// /* ---------- Manufacturers ---------- */
// export const getManufacturers = listHandler("manufacturers");
// export const saveManufacturer = saveHandler("manufacturers");
// export const deleteManufacturer = deleteHandler("manufacturers");

// /* =====================================================================
//    Orders
//    ===================================================================== */
// // Runs one transaction. If two people make an order at the same moment and get the same order number,
// // the unique key stops the second one and it is tried again with the next number.
// const withRetry = async (work) => {
//     for (let attempt = 1; ; attempt += 1) {
//         try {
//             return await sequelize.transaction(work);
//         } catch (error) {
//             if (error.name !== "SequelizeUniqueConstraintError" || attempt >= 3) throw error;
//         }
//     }
// };

// const nextOrderNo = async (Model, where, transaction) => {
//     const last = await Model.max("orderNo", { where, transaction });
//     return (last ?? 0) + 1;
// };

// const lockRow = (Model, where, transaction) =>
//     Model.findOne({ where, transaction, lock: transaction.LOCK.UPDATE });

// /* ---------- Supplier and Manufacturer orders ---------- */
// const PURCHASE = {
//     supplier: { label: "Supplier Orders", noun: "Supplier", Party: StockSupplier },
//     manufacturer: { label: "Manufacturer Orders", noun: "Manufacturer", Party: StockManufacturer },
// };

// const receiptsOf = async (appId, orderIds) => {
//     const map = new Map();
//     if (!orderIds.length) return map;
//     const rows = await StockPurchaseReceipt.findAll({
//         where: { app_id: appId, orderId: { [Op.in]: orderIds } },
//         order: [["receivedDate", "ASC"], ["id", "ASC"]],
//     });
//     rows.forEach((r) => map.set(r.orderId, [...(map.get(r.orderId) ?? []), r]));
//     return map;
// };

// const purchaseRecord = async (appId, order, isAdmin) => {
//     const receipts = await receiptsOf(appId, [order.id]);
//     return toPurchaseOrder(order, receipts.get(order.id) ?? [], isAdmin);
// };

// const purchaseHandlers = (type) => {
//     const cfg = PURCHASE[type];
//     const allowed = (a) => canManageOrders(a, type);
//     const findOrder = (id, appId, transaction) => lockRow(StockPurchaseOrder, { id, app_id: appId, partyType: type }, transaction);
//     const statusFor = (order, qty) => (order.received === 0 ? "Ordered" : order.received === qty ? "Received" : "Partially Received");

//     const list = async (req, res) => {
//         try {
//             const ctx = await authorize(req, res, allowed);
//             if (!ctx) return;
//             const rows = await StockPurchaseOrder.findAll({
//                 where: { app_id: ctx.appId, partyType: type },
//                 order: [["orderNo", "DESC"]],
//             });
//             const receipts = await receiptsOf(ctx.appId, rows.map((r) => r.id));
//             return res.status(200).json({
//                 success: true,
//                 orders: rows.map((r) => toPurchaseOrder(r, receipts.get(r.id) ?? [], ctx.access.isAdmin)),
//                 isAdmin: ctx.access.isAdmin,
//                 canManage: true,
//             });
//         } catch (error) {
//             return serverError(res, `get ${type} orders`, error);
//         }
//     };

//     // Make Order. The rate is taken from the item's price in Inventory.
//     const create = async (req, res) => {
//         try {
//             const ctx = await authorize(req, res, allowed);
//             if (!ctx) return;
//             const { appId, access } = ctx;

//             const { data, error } = validatePurchaseCreate(req.body ?? {}, cfg.noun);
//             if (error) return res.status(400).json({ success: false, message: error });

//             const [party, product] = await Promise.all([
//                 cfg.Party.findOne({ where: { id: data.partyId, app_id: appId } }),
//                 StockInventory.findOne({ where: { id: data.productId, app_id: appId } }),
//             ]);
//             if (!party || !product) {
//                 return res.status(400).json({ success: false, message: `Select a ${cfg.noun.toLowerCase()} and an item.` });
//             }

//             const order = await withRetry(async (transaction) => {
//                 const orderNo = await nextOrderNo(StockPurchaseOrder, { app_id: appId, partyType: type }, transaction);
//                 const created = await StockPurchaseOrder.create(
//                     {
//                         app_id: appId,
//                         partyType: type,
//                         orderNo,
//                         partyId: party.id,
//                         partyName: party.name,
//                         productId: product.id,
//                         productName: product.name,
//                         unit: product.unit,
//                         qty: data.qty,
//                         expectedDate: data.expectedDate,
//                         notes: data.notes,
//                         status: "Ordered",
//                         price: product.price,
//                         priceUnit: product.unit,
//                         packSize: 1,
//                         requestedBy: actor(req),
//                         updatedBy: req.user.username,
//                     },
//                     { transaction }
//                 );
//                 await writeLog(transaction, req, cfg.label, "Ordered", created.id, `#${orderNo}: ${created.qty} ${created.unit} of ${created.productName} from ${created.partyName}`);
//                 return created;
//             });

//             return res.status(200).json({
//                 success: true,
//                 message: "Order created successfully",
//                 record: await purchaseRecord(appId, order, access.isAdmin),
//             });
//         } catch (error) {
//             return serverError(res, `create ${type} order`, error);
//         }
//     };

//     // Admin corrects a mistake or changes the quantity
//     const update = async (req, res) => {
//         try {
//             const ctx = await authorize(req, res, (a) => a.isAdmin, "Only an administrator can update an order.");
//             if (!ctx) return;
//             const id = validId(req, res);
//             if (!id) return;

//             const { data, error } = validatePurchaseUpdate(req.body ?? {}, cfg.noun);
//             if (error) return res.status(400).json({ success: false, message: error });

//             const order = await sequelize.transaction(async (transaction) => {
//                 const row = await findOrder(id, ctx.appId, transaction);
//                 if (!row) throw new HttpError(404, "Order not found");
//                 if (row.status === "Cancelled") throw new HttpError(400, "Cancelled order cannot be updated");
//                 if (data.qty < row.received) throw new HttpError(400, `Already received ${row.received}. Quantity cannot be less.`);

//                 const partyChanged = data.partyId !== row.partyId;
//                 const productChanged = data.productId !== row.productId;
//                 if (row.received > 0 && (partyChanged || productChanged)) {
//                     throw new HttpError(400, "Goods are already received, so item and party cannot change");
//                 }

//                 let { partyName, productName, unit } = row;
//                 if (partyChanged) {
//                     const party = await cfg.Party.findOne({ where: { id: data.partyId, app_id: ctx.appId }, transaction });
//                     if (!party) throw new HttpError(400, `Select a ${cfg.noun.toLowerCase()} and an item.`);
//                     partyName = party.name;
//                 }
//                 if (productChanged) {
//                     const product = await StockInventory.findOne({ where: { id: data.productId, app_id: ctx.appId }, transaction });
//                     if (!product) throw new HttpError(400, `Select a ${cfg.noun.toLowerCase()} and an item.`);
//                     productName = product.name;
//                     unit = product.unit;
//                 }

//                 const before = { ...row.get({ plain: true }) };
//                 const patch = {
//                     partyId: data.partyId,
//                     partyName,
//                     productId: data.productId,
//                     productName,
//                     unit,
//                     qty: data.qty,
//                     expectedDate: data.expectedDate,
//                     notes: data.notes,
//                     price: data.price,
//                     priceUnit: data.priceUnit,
//                     packSize: data.packSize,
//                     status: statusFor(row, data.qty),
//                 };
//                 await row.update({ ...patch, updatedBy: req.user.username }, { transaction });

//                 const { partyId: _p, productId: _i, ...shown } = patch;
//                 await writeLog(transaction, req, cfg.label, "Updated", row.id, `#${row.orderNo}. ${describeChanges(before, shown) || "No changes"}`);
//                 return row;
//             });

//             return res.status(200).json({
//                 success: true,
//                 message: "Order updated successfully",
//                 record: await purchaseRecord(ctx.appId, order, true),
//             });
//         } catch (error) {
//             return serverError(res, `update ${type} order`, error);
//         }
//     };

//     // Admin only, and only while nothing is received
//     const cancel = async (req, res) => {
//         try {
//             const ctx = await authorize(req, res, (a) => a.isAdmin, "Only an administrator can cancel an order.");
//             if (!ctx) return;
//             const id = validId(req, res);
//             if (!id) return;

//             const order = await sequelize.transaction(async (transaction) => {
//                 const row = await findOrder(id, ctx.appId, transaction);
//                 if (!row) throw new HttpError(404, "Order not found");
//                 if (row.status !== "Ordered") throw new HttpError(400, "Only an order with nothing received can be cancelled");
//                 await row.update({ status: "Cancelled", updatedBy: req.user.username }, { transaction });
//                 await writeLog(transaction, req, cfg.label, "Cancelled", row.id, `#${row.orderNo}`);
//                 return row;
//             });

//             return res.status(200).json({
//                 success: true,
//                 message: "Order cancelled",
//                 record: await purchaseRecord(ctx.appId, order, true),
//             });
//         } catch (error) {
//             return serverError(res, `cancel ${type} order`, error);
//         }
//     };

//     // Receiving goods adds the quantity to Inventory (in the same transaction)
//     const receive = async (req, res) => {
//         try {
//             const ctx = await authorize(req, res, allowed);
//             if (!ctx) return;
//             const id = validId(req, res);
//             if (!id) return;

//             const order = await sequelize.transaction(async (transaction) => {
//                 const row = await findOrder(id, ctx.appId, transaction);
//                 if (!row) throw new HttpError(404, "Order not found");
//                 if (!OPEN_PURCHASE.includes(row.status)) throw new HttpError(400, "Order is already closed");

//                 const { data, error } = validateMovement(req.body ?? {}, { pending: row.qty - row.received, kind: "receipt" });
//                 if (error) throw new HttpError(400, error);

//                 const product = await lockRow(StockInventory, { id: row.productId, app_id: ctx.appId }, transaction);
//                 if (!product) throw new HttpError(404, "Item not found");

//                 const received = row.received + data.qty;
//                 const stockBefore = product.qty;
//                 await row.update(
//                     { received, status: received === row.qty ? "Received" : "Partially Received", updatedBy: req.user.username },
//                     { transaction }
//                 );
//                 await StockPurchaseReceipt.create(
//                     { app_id: ctx.appId, orderId: row.id, qty: data.qty, receivedDate: data.date, receivedBy: actor(req) },
//                     { transaction }
//                 );
//                 await product.update({ qty: stockBefore + data.qty, updatedBy: req.user.username }, { transaction });
//                 await writeLog(
//                     transaction, req, cfg.label, "Received", row.id,
//                     `#${row.orderNo}: ${data.qty} ${row.unit} on ${data.date}. Stock of ${product.name}: ${stockBefore} → ${stockBefore + data.qty}`
//                 );
//                 return row;
//             });

//             return res.status(200).json({
//                 success: true,
//                 message: "Goods received and added to Inventory",
//                 record: await purchaseRecord(ctx.appId, order, ctx.access.isAdmin),
//             });
//         } catch (error) {
//             return serverError(res, `receive ${type} order`, error);
//         }
//     };

//     return { list, create, update, cancel, receive };
// };

// const supplierOrders = purchaseHandlers("supplier");
// export const getSupplierOrders = supplierOrders.list;
// export const createSupplierOrder = supplierOrders.create;
// export const updateSupplierOrder = supplierOrders.update;
// export const cancelSupplierOrder = supplierOrders.cancel;
// export const receiveSupplierOrder = supplierOrders.receive;

// const manufacturerOrders = purchaseHandlers("manufacturer");
// export const getManufacturerOrders = manufacturerOrders.list;
// export const createManufacturerOrder = manufacturerOrders.create;
// export const updateManufacturerOrder = manufacturerOrders.update;
// export const cancelManufacturerOrder = manufacturerOrders.cancel;
// export const receiveManufacturerOrder = manufacturerOrders.receive;

// /* ---------- Client orders ---------- */
// const clientAllowed = (a) => canManageOrders(a, "client");
// const CLIENT_LABEL = "Client Orders";

// const deliveriesOf = async (appId, orderIds) => {
//     const map = new Map();
//     if (!orderIds.length) return map;
//     const rows = await StockClientDelivery.findAll({
//         where: { app_id: appId, orderId: { [Op.in]: orderIds } },
//         order: [["deliveredDate", "ASC"], ["id", "ASC"]],
//     });
//     rows.forEach((r) => map.set(r.orderId, [...(map.get(r.orderId) ?? []), r]));
//     return map;
// };

// const clientRecord = async (appId, order) => {
//     const deliveries = await deliveriesOf(appId, [order.id]);
//     return toClientOrder(order, deliveries.get(order.id) ?? []);
// };

// const findClientOrder = (id, appId, transaction) => lockRow(StockClientOrder, { id, app_id: appId }, transaction);

// export const getClientOrders = async (req, res) => {
//     try {
//         const ctx = await authorize(req, res, clientAllowed);
//         if (!ctx) return;
//         const rows = await StockClientOrder.findAll({ where: { app_id: ctx.appId }, order: [["orderNo", "DESC"]] });
//         const deliveries = await deliveriesOf(ctx.appId, rows.map((r) => r.id));
//         return res.status(200).json({
//             success: true,
//             orders: rows.map((r) => toClientOrder(r, deliveries.get(r.id) ?? [])),
//             isAdmin: ctx.access.isAdmin,
//             canManage: true,
//         });
//     } catch (error) {
//         return serverError(res, "get client orders", error);
//     }
// };

// export const createClientOrder = async (req, res) => {
//     try {
//         const ctx = await authorize(req, res, clientAllowed);
//         if (!ctx) return;
//         const { appId } = ctx;

//         const { data, error } = validateClientOrder(req.body ?? {}, { isCreate: true });
//         if (error) return res.status(400).json({ success: false, message: error });

//         const product = await StockInventory.findOne({ where: { id: data.productId, app_id: appId } });
//         if (!product) return res.status(400).json({ success: false, message: "Select an item." });

//         const order = await withRetry(async (transaction) => {
//             const orderNo = await nextOrderNo(StockClientOrder, { app_id: appId }, transaction);
//             const created = await StockClientOrder.create(
//                 {
//                     ...data,
//                     app_id: appId,
//                     orderNo,
//                     productName: product.name,
//                     unit: product.unit,
//                     delivered: 0,
//                     status: "Open",
//                     createdBy: actor(req),
//                     updatedBy: req.user.username,
//                 },
//                 { transaction }
//             );
//             await writeLog(transaction, req, CLIENT_LABEL, "Created", created.id, `#${orderNo}: ${created.qty} ${created.unit} of ${created.productName} for ${created.client}`);
//             return created;
//         });

//         return res.status(200).json({
//             success: true,
//             message: "Order created successfully",
//             record: await clientRecord(appId, order),
//         });
//     } catch (error) {
//         return serverError(res, "create client order", error);
//     }
// };

// // Admin only
// export const updateClientOrder = async (req, res) => {
//     try {
//         const ctx = await authorize(req, res, (a) => a.isAdmin, "Only an administrator can update an order.");
//         if (!ctx) return;
//         const id = validId(req, res);
//         if (!id) return;

//         const { data, error } = validateClientOrder(req.body ?? {}, { isCreate: false });
//         if (error) return res.status(400).json({ success: false, message: error });

//         const order = await sequelize.transaction(async (transaction) => {
//             const row = await findClientOrder(id, ctx.appId, transaction);
//             if (!row) throw new HttpError(404, "Order not found");
//             if (row.status === "Cancelled") throw new HttpError(400, "Cancelled order cannot be updated");
//             if (data.qty < row.delivered) throw new HttpError(400, `Already delivered ${row.delivered}. Quantity cannot be less.`);

//             const productChanged = data.productId !== row.productId;
//             if (row.delivered > 0 && productChanged) throw new HttpError(400, "Goods are already delivered, so item cannot change");

//             let { productName, unit } = row;
//             if (productChanged) {
//                 const product = await StockInventory.findOne({ where: { id: data.productId, app_id: ctx.appId }, transaction });
//                 if (!product) throw new HttpError(400, "Select an item.");
//                 productName = product.name;
//                 unit = product.unit;
//             }

//             const before = { ...row.get({ plain: true }) };
//             const patch = {
//                 ...data,
//                 productName,
//                 unit,
//                 status: row.delivered === 0 ? "Open" : row.delivered === data.qty ? "Delivered" : "Partially Delivered",
//             };
//             await row.update({ ...patch, updatedBy: req.user.username }, { transaction });

//             const { productId: _i, ...shown } = patch;
//             await writeLog(transaction, req, CLIENT_LABEL, "Updated", row.id, `#${row.orderNo}. ${describeChanges(before, shown) || "No changes"}`);
//             return row;
//         });

//         return res.status(200).json({
//             success: true,
//             message: "Order updated successfully",
//             record: await clientRecord(ctx.appId, order),
//         });
//     } catch (error) {
//         return serverError(res, "update client order", error);
//     }
// };

// // Delivering goods reduces Inventory (in the same transaction, with the stock row locked)
// export const deliverClientOrder = async (req, res) => {
//     try {
//         const ctx = await authorize(req, res, clientAllowed);
//         if (!ctx) return;
//         const id = validId(req, res);
//         if (!id) return;

//         const order = await sequelize.transaction(async (transaction) => {
//             const row = await findClientOrder(id, ctx.appId, transaction);
//             if (!row) throw new HttpError(404, "Order not found");
//             if (!OPEN_CLIENT.includes(row.status)) throw new HttpError(400, "Order is already closed");

//             const product = await lockRow(StockInventory, { id: row.productId, app_id: ctx.appId }, transaction);
//             if (!product) throw new HttpError(404, "Item not found");

//             const { data, error } = validateMovement(req.body ?? {}, { pending: row.qty - row.delivered, available: product.qty, kind: "delivery" });
//             if (error) throw new HttpError(400, error);

//             const delivered = row.delivered + data.qty;
//             const stockBefore = product.qty;
//             await row.update(
//                 { delivered, status: delivered === row.qty ? "Delivered" : "Partially Delivered", updatedBy: req.user.username },
//                 { transaction }
//             );
//             await StockClientDelivery.create(
//                 { app_id: ctx.appId, orderId: row.id, qty: data.qty, deliveredDate: data.date, deliveredBy: actor(req) },
//                 { transaction }
//             );
//             await product.update({ qty: stockBefore - data.qty, updatedBy: req.user.username }, { transaction });
//             await writeLog(
//                 transaction, req, CLIENT_LABEL, "Delivered", row.id,
//                 `#${row.orderNo}: ${data.qty} ${row.unit} on ${data.date}. Stock of ${product.name}: ${stockBefore} → ${stockBefore - data.qty}`
//             );
//             return row;
//         });

//         return res.status(200).json({
//             success: true,
//             message: "Delivery saved and Inventory updated",
//             record: await clientRecord(ctx.appId, order),
//         });
//     } catch (error) {
//         return serverError(res, "deliver client order", error);
//     }
// };

// // Anyone who can use Client Orders can cancel an open order (stock already delivered is not returned)
// export const cancelClientOrder = async (req, res) => {
//     try {
//         const ctx = await authorize(req, res, clientAllowed);
//         if (!ctx) return;
//         const id = validId(req, res);
//         if (!id) return;

//         const order = await sequelize.transaction(async (transaction) => {
//             const row = await findClientOrder(id, ctx.appId, transaction);
//             if (!row) throw new HttpError(404, "Order not found");
//             if (!OPEN_CLIENT.includes(row.status)) throw new HttpError(400, "Order is already closed");
//             await row.update({ status: "Cancelled", updatedBy: req.user.username }, { transaction });
//             await writeLog(transaction, req, CLIENT_LABEL, "Cancelled", row.id, `#${row.orderNo}`);
//             return row;
//         });

//         return res.status(200).json({
//             success: true,
//             message: "Order cancelled",
//             record: await clientRecord(ctx.appId, order),
//         });
//     } catch (error) {
//         return serverError(res, "cancel client order", error);
//     }
// };

// /* =====================================================================
//    Activity log
//    ===================================================================== */
// // Latest first. ?limit= (default 200, max 1000) and ?module= (Inventory, Suppliers, Client Orders, ...)
// export const getStockLogs = async (req, res) => {
//     try {
//         const ctx = await authorize(req, res, canViewLogs);
//         if (!ctx) return;

//         const limit = Math.min(Math.max(1, Number(req.query.limit) || 200), 1000);
//         const where = { app_id: ctx.appId };
//         if (req.query.module) where.module = String(req.query.module);

//         const rows = await StockLog.findAll({ where, order: [["createdAt", "DESC"], ["id", "DESC"]], limit });
//         return res.status(200).json({ success: true, logs: rows.map(toLog) });
//     } catch (error) {
//         return serverError(res, "get stock logs", error);
//     }
// };