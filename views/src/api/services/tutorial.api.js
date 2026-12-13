// tutorial.api.js — user manuals (PDF)
import { apiClient, downloadUrl } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.tutorials;

export const tutorialApi = {
  // { tutorials, canManage }; all = true also returns Inactive manuals (managers only)
  list: ({ all = false } = {}) => apiClient.get(E.list, all ? { all: 1 } : undefined).then((d) => ({ tutorials: d.tutorials ?? [], canManage: Boolean(d.canManage) })),
  byId: (id) => apiClient.get(E.byId(id)).then((d) => d.tutorial),
  // formData: file (PDF), title, description, sortOrder, status
  create: (formData) => apiClient.post(E.list, formData),
  update: (id, formData) => apiClient.put(E.byId(id), formData),
  remove: (id) => apiClient.delete(E.byId(id)),
  // Plain URLs (the login cookie goes with them): shown in the PDF viewer / saved as "<Manual name>.pdf"
  fileUrl: (id) => downloadUrl(E.file(id)),
  downloadUrl: (id) => downloadUrl(E.download(id)),
};
