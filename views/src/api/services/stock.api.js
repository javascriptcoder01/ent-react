// import { apiClient } from "../apiClient";
// import { ENDPOINTS } from "../apiEndpoints";

// const E = ENDPOINTS.stock;

// // Same three calls for every resource:
// //   list()      -> { success, <inventory | suppliers | manufacturers>: [...], isAdmin, canManage }
// //   save(data)  -> creates, or updates when `data` has an id. Returns { success, message, record }
// //   remove(id)  -> admin only
// const resourceApi = (listUrl, byIdUrl) => ({
//     list: () => apiClient.get(listUrl),
//     save: (data) => apiClient.post(listUrl, data),
//     remove: (id) => apiClient.delete(byIdUrl(id)),
// });

// export const inventoryApi = resourceApi(E.inventory, E.inventoryById);
// export const supplierApi = resourceApi(E.suppliers, E.supplierById);
// export const manufacturerApi = resourceApi(E.manufacturers, E.manufacturerById);

// // [{ id, at, user, module, action, recordId, details }], latest first. params: { limit, module }
// export const stockLogApi = {
//     list: (params) => apiClient.get(E.logs, params).then((d) => d.logs ?? []),
// };


// Place in: api/services/stock.api.js
import { apiClient } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.stock;

// Same three calls for every resource:
//   list()      -> { success, <inventory | suppliers | manufacturers>: [...], isAdmin, canManage }
//   save(data)  -> creates, or updates when `data` has an id. Returns { success, message, record }
//   remove(id)  -> admin only
const resourceApi = (listUrl, byIdUrl) => ({
    list: () => apiClient.get(listUrl),
    save: (data) => apiClient.post(listUrl, data),
    remove: (id) => apiClient.delete(byIdUrl(id)),
});

export const inventoryApi = resourceApi(E.inventory, E.inventoryById);
export const supplierApi = resourceApi(E.suppliers, E.supplierById);
export const manufacturerApi = resourceApi(E.manufacturers, E.manufacturerById);

// [{ id, at, user, module, action, recordId, details }], latest first. params: { limit, module }
export const stockLogApi = {
    list: (params) => apiClient.get(E.logs, params).then((d) => d.logs ?? []),
};

// Supplier orders and Manufacturer orders have the same calls (type = "supplier" | "manufacturer")
//   list()           -> { success, orders: [...], isAdmin, canManage }   (price fields only when isAdmin)
//   create(data)     -> { partyId, productId, qty, expectedDate, notes }
//   update(id, data) -> Admin only: the same fields + price, priceUnit, packSize
//   cancel(id)       -> Admin only, while nothing is received
//   receive(id, data)-> { qty, date }. Adds the quantity to Inventory
// Every call except list returns { success, message, record }
export const purchaseOrderApi = (type) => {
    const isMfr = type === "manufacturer";
    const list = isMfr ? E.manufacturerOrders : E.supplierOrders;
    const byId = isMfr ? E.manufacturerOrderById : E.supplierOrderById;
    const cancel = isMfr ? E.manufacturerOrderCancel : E.supplierOrderCancel;
    const receive = isMfr ? E.manufacturerOrderReceive : E.supplierOrderReceive;
    return {
        list: () => apiClient.get(list),
        create: (data) => apiClient.post(list, data),
        update: (id, data) => apiClient.put(byId(id), data),
        cancel: (id) => apiClient.post(cancel(id)),
        receive: (id, data) => apiClient.post(receive(id), data),
    };
};

// Client orders
//   deliver(id, data) -> { qty, date }. Reduces Inventory
export const clientOrderApi = {
    list: () => apiClient.get(E.clientOrders),
    create: (data) => apiClient.post(E.clientOrders, data),
    update: (id, data) => apiClient.put(E.clientOrderById(id), data),
    deliver: (id, data) => apiClient.post(E.clientOrderDeliver(id), data),
    cancel: (id) => apiClient.post(E.clientOrderCancel(id)),
};