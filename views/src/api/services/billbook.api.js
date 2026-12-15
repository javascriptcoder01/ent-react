// billbook.api.js — Bill Book (routes/BillBook.js)
import { apiClient, downloadUrl } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.billbook;
// POST when there is no id (create), PUT when there is one (update)
const save = (id, body, createUrl, itemUrl) => (id ? apiClient.put(itemUrl(id), body) : apiClient.post(createUrl, body));

export const billbookApi = {
  access: () => apiClient.get(E.access),

  categories: (params) => apiClient.get(E.categories, params),
  saveCategory: (id, body) => save(id, body, E.categories, E.category),
  removeCategory: (id) => apiClient.delete(E.category(id)),

  accounts: (params) => apiClient.get(E.accounts, params),
  saveAccount: (id, body) => save(id, body, E.accounts, E.account),
  removeAccount: (id) => apiClient.delete(E.account(id)),

  parties: (params) => apiClient.get(E.parties, params),

  entries: (params) => apiClient.get(E.entries, params),
  entry: (id) => apiClient.get(E.entry(id)),
  deletedEntries: (params) => apiClient.get(E.deletedEntries, params),
  // formData: entry fields + optional "attachment" file
  saveEntry: (id, formData) => save(id, formData, E.entries, E.entry),
  addPayment: (id, body) => apiClient.post(E.payment(id), body),
  removeEntry: (id) => apiClient.delete(E.entry(id)),
  restoreEntry: (id) => apiClient.post(E.restore(id)),
  // Plain URL for a browser download (the login cookie goes with it)
  exportUrl: (params) => downloadUrl(E.export, params),

  dashboard: (params) => apiClient.get(E.dashboard, params),
};
