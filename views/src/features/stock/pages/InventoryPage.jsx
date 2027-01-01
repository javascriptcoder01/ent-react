import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppSelector } from "@/hooks/useAppSelector";
import { DetailModal, FormModal, GridCards, IconBtn, Page } from "../components/Modal";
import { ITEM_CATEGORIES, ITEM_UNITS, MATERIALS, STOCK_SAVE_STATUS } from "../stock.constants";
import { selectStockInventory, selectStockSaveError, selectStockSaveStatus } from "../stockSelector";
import { stockActions } from "../stockSlice";

// Category (A-D) applies to V-Belt only
const BELT_CATEGORIES = ["A", "B", "C", "D"];
const isBelt = (name) => name === "V-Belt";

const FIELDS = [
    { name: "name", label: "Name", options: ITEM_CATEGORIES, required: true },
    { name: "sku", label: "Item Code / Part No.", required: true },
    { name: "category", label: "Category", options: BELT_CATEGORIES, required: true, showIf: (v) => isBelt(v.name) },
    { name: "size", label: "Size (Seal: ID x OD x Width, Belt: B52)", required: true },
    { name: "spec", label: "Material", options: MATERIALS, full: true },
    { name: "qty", label: "QTY", type: "number", min: 0, required: true },
    { name: "unit", label: "Unit", options: ITEM_UNITS, required: true },
    { name: "reorder", label: "Low Stock Alert At", type: "number", min: 0, required: true },
    { name: "price", label: "Price per Unit (₹, Admin only)", type: "number", min: 0, required: true },
    { name: "rack", label: "Rack / Location" },
];

export default function InventoryPage() {
    const [view, setView] = useViewMode("inventory.view");
    const [modal, setModal] = useState(null);

    // The list loads inside <InventoryContent>, which Page shows only to users who have access
    return (
        <Page
            title="Inventory"
            permission="inventory"
            actions={
                <>
                    <Button icon="bx-plus" onClick={() => setModal({ type: "form", row: {} })}>Item</Button>
                    <ViewToggle view={view} onChange={setView} label="Inventory view" />
                </>
            }
        >
            <InventoryContent view={view} modal={modal} setModal={setModal} />
        </Page>
    );
}

function InventoryContent({ view, modal, setModal }) {
    const dispatch = useDispatch();
    const { items, isAdmin: admin, loading, loaded, error } = useAppSelector(selectStockInventory);
    const saveStatus = useAppSelector(selectStockSaveStatus);
    const saveError = useAppSelector(selectStockSaveError);
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const close = () => setModal(null);

    useEffect(() => {
        dispatch(stockActions.fetchRequest({ resource: "inventory" }));
    }, [dispatch]);

    // Close the form when the server confirms the save
    useEffect(() => {
        if (saveStatus === STOCK_SAVE_STATUS.SAVED) setModal(null);
    }, [saveStatus, setModal]);

    // A fresh dialog starts without the previous error
    useEffect(() => {
        dispatch(stockActions.resetSaveStatus());
    }, [dispatch, modal]);

    // The server decides who is Admin. The price is sent to Admin only.
    const fields = admin ? FIELDS : FIELDS.filter((f) => f.name !== "price");

    // category is sent only for V-Belt
    const save = ({ category: beltCategory, ...values }) =>
        dispatch(
            stockActions.saveRequest({
                resource: "inventory",
                body: { ...values, ...(isBelt(values.name) ? { category: beltCategory } : {}), ...(modal.row?.id ? { id: modal.row.id } : {}) },
            }),
        );

    const remove = (row) => {
        if (!window.confirm(`Delete ${row.name}?`)) return;
        dispatch(stockActions.removeRequest({ resource: "inventory", id: row.id }));
    };

    const columns = [
        { key: "name", header: "Name" },
        { key: "sku", header: "Item Code" },
        { key: "category", header: "Category" },
        { key: "size", header: "Size" },
        { key: "qty", header: "QTY", render: (r) => `${r.qty} ${r.unit}` },
        { key: "stock", header: "Stock", render: (r) => <Badge tone={r.qty === 0 ? "danger" : r.qty <= r.reorder ? "warning" : "success"}>{r.qty === 0 ? "Out of Stock" : r.qty <= r.reorder ? "Low Stock" : "In Stock"}</Badge> },
        ...(admin ? [{ key: "price", header: "Price", render: (r) => `₹${r.price}` }] : []),
        {
            key: "actions", header: "Actions",
            render: (r) => (
                <div className="flex gap-1">
                    <IconBtn icon="bx-show" label="View" onClick={() => setModal({ type: "view", row: r })} />
                    <IconBtn icon="bx-edit" label="Update" onClick={() => setModal({ type: "form", row: r })} />
                    {admin && <IconBtn icon="bx-trash" label="Delete" onClick={() => remove(r)} />}
                </div>
            ),
        },
    ];

    const rows = items.filter(
        (r) => `${r.name} ${r.sku} ${r.size}`.toLowerCase().includes(search.toLowerCase()) && (!category || r.name === category || r.category === category),
    );
    const waiting = loading || (!loaded && !error);

    return (
        <>
            <FilterBar>
                <Input type="search" placeholder="Search name, code, size" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Select placeholder="All Categories" options={ITEM_CATEGORIES.map((c) => ({ value: c, label: c }))} value={category} onChange={(e) => setCategory(e.target.value)} />
            </FilterBar>
            {view === "grid" ? (
                error ? (
                    <ErrorMessage message={error} className="m-5" />
                ) : waiting && !items.length ? (
                    <Loader />
                ) : (
                    <GridCards rows={rows} columns={columns} emptyText="No items found" />
                )
            ) : (
                <DataTable columns={columns} rows={rows} loading={waiting} error={error} emptyText="No items found" />
            )}
            {/* Open only after the list is loaded, so the form knows whether the user is Admin (price field) */}
            {loaded && modal?.type === "form" && (
                <FormModal
                    title={`${modal.row.id ? "Update" : "Create"} Item`}
                    fields={fields}
                    initial={modal.row}
                    onSubmit={save}
                    onClose={close}
                    keepOpen
                    busy={saveStatus === STOCK_SAVE_STATUS.SAVING}
                    error={saveError}
                />
            )}
            {loaded && modal?.type === "view" && (
                <DetailModal title={modal.row.name} rows={fields.filter((f) => !f.showIf || f.showIf(modal.row)).map((f) => [f.label, modal.row[f.name]])} onClose={close} />
            )}
        </>
    );
}