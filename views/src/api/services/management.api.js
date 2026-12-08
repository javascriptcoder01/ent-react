import { apiClient } from "../apiClient";
import { ENDPOINTS } from "../apiEndpoints";

const E = ENDPOINTS.management;

export const hotelApi = {
  list: (params) => apiClient.get(E.hotels, params),
  byId: (id) => apiClient.get(E.hotelById(id)),
  save: (id, formData) => (id ? apiClient.put(E.updateHotel(id), formData) : apiClient.post(E.createHotel, formData)),
};

export const vendorApi = {
  // The backend answers 404 when there are no vendors
  list: (params) =>
    apiClient.get(E.vendors, params).catch((error) => {
      if (error.response?.status === 404) return { vendors: [], totalVendors: 0, totalPages: 0 };
      throw error;
    }),
  byId: (id) => apiClient.get(E.vendorById(id)).then((d) => d.data),
  save: (data) => apiClient.post(E.saveVendor, data),
};
