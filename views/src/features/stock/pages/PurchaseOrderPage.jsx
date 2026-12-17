import { useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import { STATUS_TONES, UNITS, approvePurchaseOrder, receivePurchaseOrder, rejectPurchaseOrder, today, useStore } from "../components/stockDummyData";
import { DetailModal, FormModal, IconBtn, Page } from "../components/Modal";
import PurchaseOrderForm from "../components/PurchaseOrderForm";

const STATUSES = ["Pending Approval", "Approved", "Partially Received", "Received", "Rejected"];
// price is per pack, e.g. ₹450 per Packet of 10 pieces
const total = (o) => (o.price ? `₹${((o.qty / o.packSize) * o.price).toFixed(2)}` : "Not set");
const rate = (o) => (o.price ? `₹${o.price} per ${o.priceUnit}${o.packSize > 1 ? ` of ${o.packSize}` : ""}` : "Not set");

export default function PurchaseOrderPage({ type }) {
    const isMfr = type === "manufacturer";
    const key = isMfr ? "manufacturerOrders" : "supplierOrders";
    const noun = isMfr ? "Manufacturer" : "Supplier";
    const store = useStore();
    const admin = store.role === "admin";
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [modal, setModal] = useState(null);
    const close = () => setModal(null);
    const id = modal?.row?.id;
    const listPrice = store.inventory.find((p) => p.id === modal?.row?.productId)?.price;

    const columns = [
        { key: "id", header: "Order #" },
        { key: "partyName", header: noun },
        { key: "productName", header: "Item" },
        { key: "qty", header: "Ordered", render: (o) => `${o.qty} ${o.unit}` },
        { key: "received", header: "Received" },
        { key: "pending", header: "Pending", render: (o) => (o.status === "Rejected" ? 0 : o.qty - o.received) },
        { key: "expectedDate", header: "Required By" },
        ...(admin ? [{ key: "price", header: "Rate", render: rate }, { key: "total", header: "Total", render: total }] : []),
        { key: "status", header: "Status", render: (o) => <Badge tone={STATUS_TONES[o.status]}>{o.status}</Badge> },
        {
            key: "actions", header: "Actions",
            render: (o) => (
                <div className="flex gap-1">
                    <IconBtn icon="bx-show" label="View" onClick={() => setModal({ type: "view", row: o })} />
                    {admin && o.status === "Pending Approval" && (
                        <>
                            <IconBtn icon="bx-check" label="Approve and set price" onClick={() => setModal({ type: "approve", row: o })} />
                            <IconBtn icon="bx-x" label="Reject" onClick={() => setModal({ type: "reject", row: o })} />
                        </>
                    )}
                    {["Approved", "Partially Received"].includes(o.status) && (
                        <IconBtn icon="bx-package" label="Receive goods" onClick={() => setModal({ type: "receive", row: o })} />
                    )}
                </div>
            ),
        },
    ];

    const rows = store[key].filter(
        (o) => `${o.id} ${o.partyName} ${o.productName}`.toLowerCase().includes(search.toLowerCase()) && (!status || o.status === status),
    );
    const row = store[key].find((o) => o.id === id);

    return (
        <Page title={`${noun} Orders`} permission={isMfr ? "manufacturer-orders" : "supplier-orders"} actions={<Button icon="bx-cart-add" onClick={() => setModal({ type: "new" })}>Make Order</Button>}>
            <FilterBar>
                <Input type="search" placeholder="Search order, name, item" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Select placeholder="All Statuses" options={STATUSES.map((s) => ({ value: s, label: s }))} value={status} onChange={(e) => setStatus(e.target.value)} />
            </FilterBar>
            <DataTable columns={columns} rows={rows} emptyText="No orders yet" />

            {modal?.type === "new" && <PurchaseOrderForm type={type} onClose={close} />}
            {admin && modal?.type === "approve" && (
                <FormModal
                    title={`Approve Order #${id}`}
                    submitLabel="Approve"
                    fields={[
                        { name: "price", label: "Price (₹)", type: "number", min: 0.01, required: true },
                        { name: "priceUnit", label: "Price Per", options: UNITS, required: true },
                        { name: "packSize", label: `${modal.row.unit} in one price unit`, type: "number", min: 1, required: true },
                    ]}
                    initial={{ price: listPrice, priceUnit: modal.row.unit, packSize: 1 }}
                    onSubmit={(v) => approvePurchaseOrder(key, id, v)}
                    onClose={close}
                />
            )}
            {admin && modal?.type === "reject" && (
                <FormModal title={`Reject Order #${id}`} submitLabel="Reject" fields={[{ name: "reason", label: "Reason", required: true, full: true }]} onSubmit={(v) => rejectPurchaseOrder(key, id, v.reason)} onClose={close} />
            )}
            {modal?.type === "receive" && (
                <FormModal
                    title={`Receive Order #${id} (pending ${modal.row.qty - modal.row.received} ${modal.row.unit})`}
                    submitLabel="Add to Inventory"
                    fields={[
                        { name: "qty", label: "Received Qty", type: "number", min: 1, max: modal.row.qty - modal.row.received, required: true },
                        { name: "date", label: "Received Date", type: "date", max: today(), required: true },
                    ]}
                    initial={{ date: today() }}
                    onSubmit={(v) => receivePurchaseOrder(key, id, v)}
                    onClose={close}
                />
            )}
            {modal?.type === "view" && row && (
                <DetailModal
                    title={`Order #${id}`}
                    rows={[
                        [noun, row.partyName], ["Item", row.productName], ["Ordered", `${row.qty} ${row.unit}`], ["Received", row.received],
                        ["Status", row.status], ["Requested By", row.requestedBy], ["Order Date", row.createdAt], ["Required By", row.expectedDate],
                        ["Notes", row.notes],
                        ...(row.rejectReason ? [["Reject Reason", row.rejectReason]] : []),
                        ...(admin ? [["Rate", rate(row)], ["Total", total(row)]] : []),
                        ["Receipts", row.receipts.map((r) => `${r.date}: ${r.qty}`).join(", ")],
                    ]}
                    onClose={close}
                />
            )}
        </Page>
    );
}