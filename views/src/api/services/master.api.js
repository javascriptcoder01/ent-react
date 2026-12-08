import { apiClient, downloadUrl } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const { company, files } = ENDPOINTS;

export const companyApi = {
  list: (params) => apiClient.get(company.list, params),
  byId: (id) => apiClient.get(company.byId(id)).then((d) => d.data),
  save: (data) => apiClient.post(company.save, data),
};

export const fileApi = {
  list: () => apiClient.get(files.list).then((d) => d.files ?? []),
  upload: (formData) => apiClient.post(files.upload, formData),
  remove: (id) => apiClient.delete(files.remove(id)),
  toggleStatus: (id) => apiClient.patch(`${files.toggleStatus}?id=${encodeURIComponent(id)}`),
  downloadUrl: (id) => downloadUrl(files.download, { id }),
};
