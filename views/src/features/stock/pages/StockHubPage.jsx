import { useState } from "react";
import LogsPage from "../OrderManagement/Logs/LogsPage";
import ManufacturerOrderPage from "../OrderManagement/ManufacturerOrder/ManufacturerOrderPage";
import OrdersPage from "../OrderManagement/Orders/OrdersPage";
import SuppliersOrderPage from "../OrderManagement/SuppliersOrder/SuppliersOrderPage";
import InventoryPage from "./Inventory/InventoryPage";
import ManufacturersPage from "./Manufacturers/ManufacturersPage";
import SuppliersPage from "./Suppliers/SuppliersPage";

const TABS = [
    ["Inventory", InventoryPage],
    ["Suppliers", SuppliersPage],
    ["Manufacturers", ManufacturersPage],
    ["Supplier Orders", SuppliersOrderPage],
    ["Manufacturer Orders", ManufacturerOrderPage],
    ["Client Orders", OrdersPage],
    ["Logs", LogsPage],
];

export default function StockManagementPage() {
    const [tab, setTab] = useState(0);
    const Active = TABS[tab][1];
    return (
        <>
            <div className="mb-4 flex flex-wrap gap-2">
                {TABS.map(([label], i) => (
                    <button key={label} type="button" className={`btn btn-sm ${i === tab ? "btn-primary" : "btn-label"}`} onClick={() => setTab(i)}>
                        {label}
                    </button>
                ))}
            </div>
            <Active />
        </>
    );
}