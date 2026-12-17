import { useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import { CATEGORIES, UNITS, deleteRecord, saveRecord, useStore } from "../components/stockDummyData";
import { DetailModal, FormModal, GridCards, IconBtn, Page } from "../components/Modal";

const FIELDS = [
    { name: "name", label: "Name", required: true },
    { name: "sku", label: "Item Code / Part No.", required: true },
    { name: "category", label: "Category", options: CATEGORIES, required: true },
    { name: "size", label: "Size (Seal: ID x OD x Width, Belt: B52)", required: true },
    { name: "spec", label: "Material / Type (NBR, Viton, Double Lip, Cogged)", full: true },
    { name: "qty", label: "QTY", type: "number", min: 0, required: true },
    { name: "unit", label: "Unit", options: UNITS, required: true },
    { name: "reorder", label: "Low Stock Alert At", type: "number", min: 0, required: true },
    { name: "price", label: "Price per Unit (₹, Admin only)", type: "number", min: 0, required: true },
    { name: "rack", label: "Rack / Location" },
];
const NUMBERS = ["qty", "reorder", "price"];

export default function InventoryPage() {
    const { inventory, role } = useStore();
    const admin = role === "admin";
    const [view, setView] = useViewMode("inventory.view");
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const [modal, setModal] = useState(null);
    const close = () => setModal(null);

    const save = (v) => saveRecord("inventory", { ...modal.row, ...v, ...Object.fromEntries(NUMBERS.map((n) => [n, Number(v[n])])) });

    const remove = (row) => {
        if (!window.confirm(`Delete ${row.name}?`)) return;
        try {
            deleteRecord("inventory", row.id);
        } catch (e) {
            window.alert(e.message);
        }
    };

    const columns = [
        { key: "name", header: "Name" },
        { key: "sku", header: "Item Code" },
        { key: "category", header: "Category" },
        { key: "size", header: "Size" },
        { key: "qty", header: "QTY", render: (r) => `${r.qty} ${r.unit}` },
        { key: "stock", header: "Stock", render: (r) => <Badge tone={r.qty === 0 ? "danger" : r.qty <= r.reorder ? "warning" : "success"}>{r.qty === 0 ? "Out of Stock" : r.qty <= r.reorder ? "Low Stock" : "In Stock"}</Badge> },
        { key: "price", header: "Price", render: (r) => `₹${r.price}` },
        {
            key: "actions", header: "Actions",
            render: (r) => (
                <div className="flex gap-1">
                    <IconBtn icon="bx-show" label="View" onClick={() => setModal({ type: "view", row: r })} />
                    <IconBtn icon="bx-edit" label="Update" onClick={() => setModal({ type: "form", row: r })} />
                    <IconBtn icon="bx-trash" label="Delete" onClick={() => remove(r)} />
                </div>
            ),
        },
    ];

    const rows = inventory.filter(
        (r) => `${r.name} ${r.sku} ${r.size}`.toLowerCase().includes(search.toLowerCase()) && (!category || r.category === category),
    );

    return (
        <Page
            title="Inventory"
            adminOnly
            actions={
                <>
                    <Button icon="bx-plus" onClick={() => setModal({ type: "form", row: {} })}>Item</Button>
                    <ViewToggle view={view} onChange={setView} label="Inventory view" />
                </>
            }
        >
            <FilterBar>
                <Input type="search" placeholder="Search name, code, size" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Select placeholder="All Categories" options={CATEGORIES.map((c) => ({ value: c, label: c }))} value={category} onChange={(e) => setCategory(e.target.value)} />
            </FilterBar>
            {view === "grid" ? (
                <GridCards rows={rows} columns={columns} emptyText="No items found" />
            ) : (
                <DataTable columns={columns} rows={rows} emptyText="No items found" />
            )}
            {admin && modal?.type === "form" && (
                <FormModal title={`${modal.row.id ? "Update" : "Create"} Item`} fields={FIELDS} initial={modal.row} onSubmit={save} onClose={close} />
            )}
            {admin && modal?.type === "view" && (
                <DetailModal title={modal.row.name} rows={FIELDS.map((f) => [f.label, modal.row[f.name]])} onClose={close} />
            )}
        </Page>
    );
}