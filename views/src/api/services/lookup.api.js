import { apiClient } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";
import { parseJsonArray } from "@/utils/formatters";

const E = ENDPOINTS.lookup;

export const lookupApi = {
  states: () => apiClient.get(E.states).then(parseJsonArray),
  cities: () => apiClient.get(E.cities).then(parseJsonArray),
  field: (elementId) => apiClient.get(E.field, { elementId }).then((d) => d.data ?? []),
  addDepartment: (dept) => apiClient.post(E.addDepartment, { dept }),
  addVendorType: (vendorType) => apiClient.post(E.addVendorType, { vendorType }),
};
