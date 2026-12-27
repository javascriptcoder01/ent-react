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
import PurchaseOrderForm from "../components/PurchaseOrderForm";
import { OPEN_PURCHASE, STATUS_TONES, useStore } from "../components/stockDummyData";
// import { useStockSync } from "../components/useStockSync";
import { DetailModal, FormModal, GridCards, IconBtn, Page } from "../components/Modal";
import { PARTY_CATEGORIES, PARTY_STATUSES, PAYMENT_TERMS, STOCK_SAVE_STATUS } from "../stock.constants";
import { selectStockManufacturers, selectStockSaveError, selectStockSaveStatus, selectStockSuppliers } from "../stockSelector";
import { stockActions } from "../stockSlice";
import { useStockSync } from "../hooks/useStockSync";

// Shared by Suppliers and Manufacturers
export default function PartyPage({ type }) {
    const isMfr = type === "manufacturer";
    const key = isMfr ? "manufacturers" : "suppliers";
    const noun = isMfr ? "Manufacturer" : "Supplier";
    const [view, setView] = useViewMode(`${key}.view`);
    const [modal, setModal] = useState(null); // { type: "form" | "view" | "order", row }

    // The list loads inside <PartyContent>, which Page shows only to users who have access
    return (
        <Page
            title={`${noun}s`}
            permission={key}
            actions={
                <>
                    <Button icon="bx-plus" onClick={() => setModal({ type: "form", row: { status: "Active" } })}>{noun}</Button>
                    <Button icon="bx-cart-add" onClick={() => setModal({ type: "order" })}>Make Order</Button>
                    <ViewToggle view={view} onChange={setView} label={`${noun}s view`} />
                </>
            }
        >
            <PartyContent type={type} view={view} modal={modal} setModal={setModal} />
        </Page>
    );
}

function PartyContent({ type, view, modal, setModal }) {
    const isMfr = type === "manufacturer";
    const key = isMfr ? "manufacturers" : "suppliers";
    const orderKey = isMfr ? "manufacturerOrders" : "supplierOrders";
    const noun = isMfr ? "Manufacturer" : "Supplier";
    const dispatch = useDispatch();
    const { items, isAdmin: admin, loading, loaded, error } = useAppSelector(isMfr ? selectStockManufacturers : selectStockSuppliers);
    const saveStatus = useAppSelector(selectStockSaveStatus);
    const saveError = useAppSelector(selectStockSaveError);
    const store = useStore(); // open orders still come from the in-memory store (Orders backend is the next phase)
    useStockSync(["inventory"]); // items for the "Make Order" form; the parties are copied into the store too
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const close = () => setModal(null);

    useEffect(() => {
        dispatch(stockActions.fetchRequest({ resource: key }));
    }, [dispatch, key]);

    // Close the form when the server confirms the save
    useEffect(() => {
        if (saveStatus === STOCK_SAVE_STATUS.SAVED) setModal(null);
    }, [saveStatus, setModal]);

    // A fresh dialog starts without the previous error
    useEffect(() => {
        dispatch(stockActions.resetSaveStatus());
    }, [dispatch, modal]);

    const fields = [
        { name: "name", label: `${noun} Name`, required: true },
        { name: "contactPerson", label: "Contact Person" },
        { name: "contact", label: "Contact", type: "tel", required: true, pattern: "[0-9+ \\-]{7,15}", title: "7 to 15 digits" },
        { name: "email", label: "Email", type: "email", required: true },
        { name: "address", label: "Address", required: true, full: true },
        { name: "gst", label: "GST (Optional)", pattern: "[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]", title: "15 character GSTIN in capitals" },
        { name: "category", label: isMfr ? "Product Manufactured" : "Product Supplied", options: PARTY_CATEGORIES, required: true },
        { name: "leadDays", label: isMfr ? "Production Lead Time (days)" : "Delivery Lead Time (days)", type: "number", min: 0 },
        ...(isMfr ? [{ name: "moq", label: "Minimum Order Qty", type: "number", min: 1 }] : []),
        { name: "paymentTerms", label: "Payment Terms", options: PAYMENT_TERMS },
        { name: "status", label: "Status", options: PARTY_STATUSES, required: true },
    ];

    const openCount = (id) => store[orderKey].filter((o) => o.partyId === id && OPEN_PURCHASE.includes(o.status)).length;

    const save = (values) =>
        dispatch(stockActions.saveRequest({ resource: key, body: { ...values, ...(modal.row?.id ? { id: modal.row.id } : {}) } }));

    const remove = (row) => {
        if (!window.confirm(`Delete ${row.name}?`)) return;
        dispatch(stockActions.removeRequest({ resource: key, id: row.id }));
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

    const rows = items.filter(
        (r) => `${r.name} ${r.contact} ${r.email}`.toLowerCase().includes(search.toLowerCase()) && (!category || r.category === category),
    );
    const waiting = loading || (!loaded && !error);

    return (
        <>
            <FilterBar>
                <Input type="search" placeholder="Search name, contact, email" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Select placeholder="All Products" options={PARTY_CATEGORIES.map((c) => ({ value: c, label: c }))} value={category} onChange={(e) => setCategory(e.target.value)} />
            </FilterBar>
            {view === "grid" ? (
                error ? (
                    <ErrorMessage message={error} className="m-5" />
                ) : waiting && !items.length ? (
                    <Loader />
                ) : (
                    <GridCards rows={rows} columns={columns} emptyText={`No ${key} found`} />
                )
            ) : (
                <DataTable columns={columns} rows={rows} loading={waiting} error={error} emptyText={`No ${key} found`} />
            )}

            {modal?.type === "form" && (
                <FormModal
                    title={`${modal.row.id ? "Update" : "Add"} ${noun}`}
                    fields={fields}
                    initial={modal.row}
                    onSubmit={save}
                    onClose={close}
                    keepOpen
                    busy={saveStatus === STOCK_SAVE_STATUS.SAVING}
                    error={saveError}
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
        </>
    );
}