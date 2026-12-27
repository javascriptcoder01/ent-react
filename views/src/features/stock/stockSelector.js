// Place in: features/stock/stockSelector.js
const stock = (state) => state.stock;

// { items, isAdmin, canManage, loading, loaded, error }
export const selectStockInventory = (s) => stock(s).inventory;
export const selectStockSuppliers = (s) => stock(s).suppliers;
export const selectStockManufacturers = (s) => stock(s).manufacturers;

export const selectStockSaveStatus = (s) => stock(s).saveStatus;
export const selectStockSaveError = (s) => stock(s).saveError;
export const selectStockBusy = (s) => stock(s).busy;

// { items, loading, loaded, error }
export const selectStockLogs = (s) => stock(s).logs;