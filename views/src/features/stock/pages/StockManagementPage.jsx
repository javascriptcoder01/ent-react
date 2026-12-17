import { useState } from "react";
import InventoryPage from "./InventoryPage";
import SuppliersPage from "./SuppliersPage";
import ManufacturersPage from "./ManufacturersPage";
import SuppliersOrderPage from "./SuppliersOrderPage";
import ManufacturerOrderPage from "./ManufacturerOrderPage";
import OrdersPage from "./OrdersPage";
import LogsPage from "./LogsPage";

const TABS = [
    ["Inventory", InventoryPage],
    ["Suppliers", SuppliersPage],
    ["Manufacturers", ManufacturersPage],
    ["Supplier Orders", SuppliersOrderPage],
    ["Manufacturer Orders", ManufacturerOrderPage],
    ["Client Orders", OrdersPage],
    ["Logs", LogsPage],
];

export default function StockHubPage() {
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