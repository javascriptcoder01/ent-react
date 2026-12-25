import { useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import PurchaseOrderForm from "../components/PurchaseOrderForm";
import { CATEGORIES, OPEN_PURCHASE, PAYMENT_TERMS, STATUS_TONES, deleteRecord, saveRecord, useStore } from "../components/stockDummyData";
import { DetailModal, FormModal, GridCards, IconBtn, Page } from "../components/Modal";

// Shared by Suppliers and Manufacturers
export default function PartyPage({ type }) {
    const isMfr = type === "manufacturer";
    const key = isMfr ? "manufacturers" : "suppliers";
    const orderKey = isMfr ? "manufacturerOrders" : "supplierOrders";
    const noun = isMfr ? "Manufacturer" : "Supplier";
    const store = useStore();
    const admin = store.role === "admin";
    const [view, setView] = useViewMode(`${key}.view`);
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const [modal, setModal] = useState(null); // { type: "form" | "view" | "order", row }
    const close = () => setModal(null);

    const fields = [
        { name: "name", label: `${noun} Name`, required: true },
        { name: "contactPerson", label: "Contact Person" },
        { name: "contact", label: "Contact", type: "tel", required: true, pattern: "[0-9+ \\-]{7,15}", title: "7 to 15 digits" },
        { name: "email", label: "Email", type: "email", required: true },
        { name: "address", label: "Address", required: true, full: true },
        { name: "gst", label: "GST (Optional)", pattern: "[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]", title: "15 character GSTIN in capitals" },
        { name: "category", label: isMfr ? "Product Manufactured" : "Product Supplied", options: CATEGORIES, required: true },
        { name: "leadDays", label: isMfr ? "Production Lead Time (days)" : "Delivery Lead Time (days)", type: "number", min: 0 },
        ...(isMfr ? [{ name: "moq", label: "Minimum Order Qty", type: "number", min: 1 }] : []),
        { name: "paymentTerms", label: "Payment Terms", options: PAYMENT_TERMS },
        { name: "status", label: "Status", options: ["Active", "Inactive"], required: true },
    ];

    const openCount = (id) => store[orderKey].filter((o) => o.partyId === id && OPEN_PURCHASE.includes(o.status)).length;

    const remove = (row) => {
        if (!window.confirm(`Delete ${row.name}?`)) return;
        try {
            deleteRecord(key, row.id);
        } catch (e) {
            window.alert(e.message);
        }
    };

    const actions = (row) => (
        <div className="flex gap-1">
            <IconBtn icon="bx-show" label="View" onClick={() => setModal({ type: "view", row })} />
            <IconBtn icon="bx-edit" label="Update" onClick={() => setModal({ type: "form", row })} />
            {admin && <IconBtn icon="bx-trash" label="Delete" onClick={() => remove(row)} />}
        </div>
    );

    const columns = [
        { key: "name", header: "Name" },
        { key: "contact", header: "Contact" },
        { key: "email", header: "Email" },
        { key: "category", header: "Product" },
        { key: "open", header: "Open Orders", render: (r) => openCount(r.id) },
        { key: "status", header: "Status", render: (r) => <Badge tone={STATUS_TONES[r.status]}>{r.status}</Badge> },
        { key: "actions", header: "Actions", render: actions },
    ];

    const rows = store[key].filter(
        (r) => `${r.name} ${r.contact} ${r.email}`.toLowerCase().includes(search.toLowerCase()) && (!category || r.category === category),
    );

    return (
        <Page
            title={`${noun}s`}
            permission={isMfr ? "manufacturers" : "suppliers"}
            actions={
                <>
                    <Button icon="bx-plus" onClick={() => setModal({ type: "form", row: { status: "Active" } })}>{noun}</Button>
                    <Button icon="bx-cart-add" onClick={() => setModal({ type: "order" })}>Make Order</Button>
                    <ViewToggle view={view} onChange={setView} label={`${noun}s view`} />
                </>
            }
        >
            <FilterBar>
                <Input type="search" placeholder="Search name, contact, email" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Select placeholder="All Products" options={CATEGORIES.map((c) => ({ value: c, label: c }))} value={category} onChange={(e) => setCategory(e.target.value)} />
            </FilterBar>
            {view === "grid" ? (
                <GridCards rows={rows} columns={columns} emptyText={`No ${key} found`} />
            ) : (
                <DataTable columns={columns} rows={rows} emptyText={`No ${key} found`} />
            )}

            {modal?.type === "form" && (
                <FormModal
                    title={`${modal.row.id ? "Update" : "Add"} ${noun}`}
                    fields={fields}
                    initial={modal.row}
                    onSubmit={(v) => saveRecord(key, { ...modal.row, ...v })}
                    onClose={close}
                />
            )}
            {modal?.type === "view" && (
                <DetailModal
                    title={modal.row.name}
                    rows={[...fields.map((f) => [f.label, modal.row[f.name]]), ["Open Orders", openCount(modal.row.id)]]}
                    onClose={close}
                />
            )}
            {modal?.type === "order" && <PurchaseOrderForm type={type} onClose={close} />}
        </Page>
    );
}