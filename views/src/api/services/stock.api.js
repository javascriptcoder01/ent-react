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