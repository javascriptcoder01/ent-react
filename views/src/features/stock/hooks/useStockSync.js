// // Place in: features/stock/components/useStockSync.js
// // The Orders screens still run on the in-memory store (stockDummyData) until their backend is built.
// // This loads the lists into Redux (quietly) and copies them into that store, so an order always
// // points at a real database record. Call it at the top of a page that needs items / parties in the store.
// //   useStockSync(["inventory"])  -> only the lists you pass are requested
// import { useEffect } from "react";
// import { useDispatch } from "react-redux";
// import { useAppSelector } from "@/hooks/useAppSelector";
// import { STOCK_RESOURCES } from "../stock.constants";
// import { selectStockInventory, selectStockManufacturers, selectStockSuppliers } from "../stockSelector";
// import { stockActions } from "../stockSlice";
// import { hydrateStore } from "../components/stockDummyData";
// // import { hydrateStore } from "./stockDummyData";

// export function useStockSync(resources = STOCK_RESOURCES) {
//     const dispatch = useDispatch();
//     const inventory = useAppSelector(selectStockInventory);
//     const suppliers = useAppSelector(selectStockSuppliers);
//     const manufacturers = useAppSelector(selectStockManufacturers);
//     const wanted = resources.join(",");

//     useEffect(() => {
//         wanted.split(",").forEach((resource) => dispatch(stockActions.fetchRequest({ resource, silent: true })));
//     }, [dispatch, wanted]);

//     // Copy whatever is loaded (by this page or another) into the in-memory store
//     useEffect(() => {
//         if (inventory.loaded) hydrateStore({ inventory: inventory.items });
//     }, [inventory.loaded, inventory.items]);
//     useEffect(() => {
//         if (suppliers.loaded) hydrateStore({ suppliers: suppliers.items });
//     }, [suppliers.loaded, suppliers.items]);
//     useEffect(() => {
//         if (manufacturers.loaded) hydrateStore({ manufacturers: manufacturers.items });
//     }, [manufacturers.loaded, manufacturers.items]);
// }