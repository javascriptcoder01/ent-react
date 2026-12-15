import { apiClient } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const { hr, permissions } = ENDPOINTS;

export const userApi = {
  list: () => apiClient.get(hr.employees).then((d) => d.employees ?? []),
  byId: (id) => apiClient.get(hr.byId(id)).then((d) => d.employee),
  create: (formData) => apiClient.post(hr.create, formData),
  update: (id, formData) => apiClient.post(hr.update(id), formData),
  // status: true = Active, false = Inactive (an inactive employee cannot log in)
  setStatus: (id, status) => apiClient.put(hr.status(id), { status }),
  extra: (id) => apiClient.get(hr.extra(id)),
  saveExtra: (id, formData) => apiClient.post(hr.extra(id), formData),
  leads: (id, range) => apiClient.get(hr.leads(id), range),
  leadInteractions: (id, range) => apiClient.get(hr.leadInteractions(id), range),
  clientInteractions: (id, range) => apiClient.get(hr.clientInteractions(id), range),
  permissions: (id) => apiClient.get(permissions.byEmployee(id)).then((d) => d.permissions),
  savePermissions: (employeeId, value) => apiClient.post(permissions.update, { employeeId, permissions: value }),
};
