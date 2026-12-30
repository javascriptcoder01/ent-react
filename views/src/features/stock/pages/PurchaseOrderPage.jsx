// import { useState } from "react";
// import Badge from "@/components/common/Badge";
// import Button from "@/components/common/Button";
// import DataTable from "@/components/common/DataTable";
// import FilterBar from "@/components/common/FilterBar";
// import Input, { Select } from "@/components/common/Input";
// import { STATUS_TONES, cancelPurchaseOrder, receivePurchaseOrder, today, useStore } from "../components/stockDummyData";
// import { DetailModal, FormModal, IconBtn, Page } from "../components/Modal";
// import PurchaseOrderForm from "../components/PurchaseOrderForm";

// const STATUSES = ["Ordered", "Partially Received", "Received", "Cancelled"];
// // price is per pack, e.g. ₹450 per Packet of 10 pieces
// const total = (o) => (o.price ? `₹${((o.qty / o.packSize) * o.price).toFixed(2)}` : "Not set");
// const rate = (o) => (o.price ? `₹${o.price} per ${o.priceUnit}${o.packSize > 1 ? ` of ${o.packSize}` : ""}` : "Not set");

// export default function PurchaseOrderPage({ type }) {
//     const isMfr = type === "manufacturer";
//     const key = isMfr ? "manufacturerOrders" : "supplierOrders";
//     const noun = isMfr ? "Manufacturer" : "Supplier";
//     const store = useStore();
//     const admin = store.role === "admin";
//     const [search, setSearch] = useState("");
//     const [status, setStatus] = useState("");
//     const [modal, setModal] = useState(null);
//     const close = () => setModal(null);
//     const id = modal?.row?.id;

//     const columns = [
//         { key: "id", header: "Order #" },
//         { key: "partyName", header: noun },
//         { key: "productName", header: "Item" },
//         { key: "qty", header: "Ordered", render: (o) => `${o.qty} ${o.unit}` },
//         { key: "received", header: "Received" },
//         { key: "pending", header: "Pending", render: (o) => (o.status === "Cancelled" ? 0 : o.qty - o.received) },
//         { key: "expectedDate", header: "Required By" },
//         ...(admin ? [{ key: "price", header: "Rate", render: rate }, { key: "total", header: "Total", render: total }] : []),
//         { key: "status", header: "Status", render: (o) => <Badge tone={STATUS_TONES[o.status]}>{o.status}</Badge> },
//         {
//             key: "actions", header: "Actions",
//             render: (o) => (
//                 <div className="flex gap-1">
//                     <IconBtn icon="bx-show" label="View" onClick={() => setModal({ type: "view", row: o })} />
//                     {admin && o.status !== "Cancelled" && (
//                         <IconBtn icon="bx-edit" label="Update" onClick={() => setModal({ type: "edit", row: o })} />
//                     )}
//                     {admin && o.status === "Ordered" && (
//                         <IconBtn icon="bx-x" label="Cancel order" onClick={() => window.confirm(`Cancel order #${o.id}?`) && cancelPurchaseOrder(key, o.id)} />
//                     )}
//                     {["Ordered", "Partially Received"].includes(o.status) && (
//                         <IconBtn icon="bx-package" label="Receive goods" onClick={() => setModal({ type: "receive", row: o })} />
//                     )}
//                 </div>
//             ),
//         },
//     ];

//     const rows = store[key].filter(
//         (o) => `${o.id} ${o.partyName} ${o.productName}`.toLowerCase().includes(search.toLowerCase()) && (!status || o.status === status),
//     );
//     const row = store[key].find((o) => o.id === id);

//     return (
//         <Page title={`${noun} Orders`} permission={isMfr ? "manufacturer-orders" : "supplier-orders"} actions={<Button icon="bx-cart-add" onClick={() => setModal({ type: "new" })}>Make Order</Button>}>
//             <FilterBar>
//                 <Input type="search" placeholder="Search order, name, item" value={search} onChange={(e) => setSearch(e.target.value)} />
//                 <Select placeholder="All Statuses" options={STATUSES.map((s) => ({ value: s, label: s }))} value={status} onChange={(e) => setStatus(e.target.value)} />
//             </FilterBar>
//             <DataTable columns={columns} rows={rows} emptyText="No orders yet" />

//             {modal?.type === "new" && <PurchaseOrderForm type={type} onClose={close} />}
//             {admin && modal?.type === "edit" && <PurchaseOrderForm type={type} order={modal.row} onClose={close} />}
//             {modal?.type === "receive" && (
//                 <FormModal
//                     title={`Receive Order #${id} (pending ${modal.row.qty - modal.row.received} ${modal.row.unit})`}
//                     submitLabel="Add to Inventory"
//                     fields={[
//                         { name: "qty", label: "Received Qty", type: "number", min: 1, max: modal.row.qty - modal.row.received, required: true },
//                         { name: "date", label: "Received Date", type: "date", max: today(), required: true },
//                     ]}
//                     initial={{ date: today() }}
//                     onSubmit={(v) => receivePurchaseOrder(key, id, v)}
//                     onClose={close}
//                 />
//             )}
//             {modal?.type === "view" && row && (
//                 <DetailModal
//                     title={`Order #${id}`}
//                     rows={[
//                         [noun, row.partyName], ["Item", row.productName], ["Ordered", `${row.qty} ${row.unit}`], ["Received", row.received],
//                         ["Status", row.status], ["Ordered By", row.requestedBy], ["Order Date", row.createdAt], ["Required By", row.expectedDate],
//                         ["Notes", row.notes],
//                         ...(admin ? [["Rate", rate(row)], ["Total", total(row)]] : []),
//                         ["Receipts", row.receipts.map((r) => `${r.date}: ${r.qty}`).join(", ")],
//                     ]}
//                     onClose={close}
//                 />
//             )}
//         </Page>
//     );
// }









// Place in: features/stock/pages/PurchaseOrderPage.jsx
// Supplier Orders and Manufacturer Orders (type = "supplier" | "manufacturer"), on the real API.
import { useState } from "react";
import { purchaseOrderApi } from "@/api/services/stock.api";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import { useAsync } from "@/hooks/useAsync";
import { toast } from "@/utils/toast";
import { errorText } from "@/utils/whatsapp";

import { DetailModal, FormModal, IconBtn, Page } from "../components/Modal";
import PurchaseOrderForm from "../components/PurchaseOrderForm";
import { OPEN_PURCHASE, PURCHASE_STATUSES, STATUS_TONES, today } from "../stock.constants";

// price is per pack, e.g. ₹450 per Packet of 10 pieces (the server sends it to Admin only)
const total = (o) => (o.price ? `₹${((o.qty / o.packSize) * o.price).toFixed(2)}` : "Not set");
const rate = (o) => (o.price ? `₹${o.price} per ${o.priceUnit}${o.packSize > 1 ? ` of ${o.packSize}` : ""}` : "Not set");

export default function PurchaseOrderPage({ type }) {
    const isMfr = type === "manufacturer";
    const noun = isMfr ? "Manufacturer" : "Supplier";
    const api = purchaseOrderApi(type);
    const { data, loading, error, reload } = useAsync(() => api.list(), [type]);
    const orders = data?.orders ?? [];
    const admin = Boolean(data?.isAdmin);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [modal, setModal] = useState(null);
    const close = () => setModal(null);
    const row = orders.find((o) => o.id === modal?.row?.id);

    const cancel = async (o) => {
        if (!window.confirm(`Cancel order #${o.orderNo}?`)) return;
        try {
            const d = await api.cancel(o.id);
            toast.success(d?.message ?? "Order cancelled");
            reload();
        } catch (e) {
            toast.error(errorText(e, "Could not cancel the order"));
        }
    };

    const columns = [
        { key: "orderNo", header: "Order #" },
        { key: "partyName", header: noun },
        { key: "productName", header: "Item" },
        { key: "qty", header: "Ordered", render: (o) => `${o.qty} ${o.unit}` },
        { key: "received", header: "Received" },
        { key: "pending", header: "Pending", render: (o) => (o.status === "Cancelled" ? 0 : o.qty - o.received) },
        { key: "expectedDate", header: "Required By", render: (o) => o.expectedDate || "-" },
        ...(admin ? [{ key: "price", header: "Rate", render: rate }, { key: "total", header: "Total", render: total }] : []),
        { key: "status", header: "Status", render: (o) => <Badge tone={STATUS_TONES[o.status]}>{o.status}</Badge> },
        {
            key: "actions", header: "Actions",
            render: (o) => (
                <div className="flex gap-1">
                    <IconBtn icon="bx-show" label="View" onClick={() => setModal({ type: "view", row: o })} />
                    {admin && o.status !== "Cancelled" && (
                        <IconBtn icon="bx-edit" label="Update" onClick={() => setModal({ type: "edit", row: o })} />
                    )}
                    {admin && o.status === "Ordered" && <IconBtn icon="bx-x" label="Cancel order" onClick={() => cancel(o)} />}
                    {OPEN_PURCHASE.includes(o.status) && (
                        <IconBtn icon="bx-package" label="Receive goods" onClick={() => setModal({ type: "receive", row: o })} />
                    )}
                </div>
            ),
        },
    ];

    const rows = orders.filter(
        (o) => `${o.orderNo} ${o.partyName} ${o.productName}`.toLowerCase().includes(search.toLowerCase()) && (!status || o.status === status),
    );

    return (
        <Page title={`${noun} Orders`} permission={isMfr ? "manufacturer-orders" : "supplier-orders"} actions={<Button icon="bx-cart-add" onClick={() => setModal({ type: "new" })}>Make Order</Button>}>
            <FilterBar>
                <Input type="search" placeholder="Search order, name, item" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Select placeholder="All Statuses" options={PURCHASE_STATUSES.map((s) => ({ value: s, label: s }))} value={status} onChange={(e) => setStatus(e.target.value)} />
            </FilterBar>
            <DataTable columns={columns} rows={rows} loading={loading} error={error} emptyText="No orders yet" />

            {modal?.type === "new" && <PurchaseOrderForm type={type} onClose={close} onSaved={reload} />}
            {admin && modal?.type === "edit" && row && <PurchaseOrderForm type={type} order={row} onClose={close} onSaved={reload} />}
            {modal?.type === "receive" && row && (
                <FormModal
                    title={`Receive Order #${row.orderNo} (pending ${row.qty - row.received} ${row.unit})`}
                    submitLabel="Add to Inventory"
                    fields={[
                        { name: "qty", label: "Received Qty", type: "number", min: 1, max: row.qty - row.received, step: 1, required: true },
                        { name: "date", label: "Received Date", type: "date", max: today(), required: true },
                    ]}
                    initial={{ date: today() }}
                    onSubmit={async (v) => {
                        const d = await api.receive(row.id, v);
                        toast.success(d?.message ?? "Goods received");
                        reload();
                    }}
                    onClose={close}
                />
            )}
            {modal?.type === "view" && row && (
                <DetailModal
                    title={`Order #${row.orderNo}`}
                    rows={[
                        [noun, row.partyName], ["Item", row.productName], ["Ordered", `${row.qty} ${row.unit}`], ["Received", row.received],
                        ["Status", row.status], ["Ordered By", row.requestedBy], ["Order Date", row.createdAt], ["Required By", row.expectedDate],
                        ["Notes", row.notes],
                        ...(admin ? [["Rate", rate(row)], ["Total", total(row)]] : []),
                        ["Receipts", row.receipts.map((r) => `${r.date}: ${r.qty}`).join(", ")],
                    ]}
                    onClose={close}
                />
            )}
        </Page>
    );
}