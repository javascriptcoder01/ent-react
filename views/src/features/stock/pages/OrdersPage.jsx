// import { useState } from "react";
// import Badge from "@/components/common/Badge";
// import Button from "@/components/common/Button";
// import DataTable from "@/components/common/DataTable";
// import FilterBar from "@/components/common/FilterBar";
// import Input, { Select } from "@/components/common/Input";
// import { OPEN_CLIENT, STATUS_TONES, cancelClientOrder, createClientOrder, deliverClientOrder, today, updateClientOrder, useStore } from "../components/stockDummyData";
// import { DetailModal, FormModal, IconBtn, Page } from "../components/Modal";

// const STATUSES = ["Open", "Partially Delivered", "Delivered", "Cancelled"];
// const LEAD_SOURCES = ["IndiaMART", "Just Dial", "Website", "Reference"];

// export default function OrdersPage() {
//     const { clientOrders, inventory, role } = useStore();
//     const admin = role === "admin";
//     const [search, setSearch] = useState("");
//     const [status, setStatus] = useState("");
//     const [modal, setModal] = useState(null);
//     const close = () => setModal(null);
//     const stock = (productId) => inventory.find((p) => p.id === productId)?.qty ?? 0;
//     const row = clientOrders.find((o) => o.id === modal?.row?.id);

//     const columns = [
//         { key: "id", header: "Order #" },
//         { key: "client", header: "Client" },
//         { key: "company", header: "Company", render: (o) => o.company || "-" },
//         { key: "gstNo", header: "GST No", render: (o) => o.gstNo || "-" },
//         { key: "enquiryRef", header: "Lead Source", render: (o) => o.enquiryRef || "-" },
//         { key: "productName", header: "Item" },
//         { key: "qty", header: "Qty", render: (o) => `${o.qty} ${o.unit}` },
//         { key: "delivered", header: "Delivered" },
//         { key: "stock", header: "In Stock", render: (o) => stock(o.productId) },
//         { key: "dueDate", header: "Due Date" },
//         { key: "status", header: "Status", render: (o) => <Badge tone={STATUS_TONES[o.status]}>{o.status}</Badge> },
//         {
//             key: "actions", header: "Actions",
//             render: (o) => (
//                 <div className="flex gap-1">
//                     <IconBtn icon="bx-show" label="View" onClick={() => setModal({ type: "view", row: o })} />
//                     {admin && o.status !== "Cancelled" && (
//                         <IconBtn icon="bx-edit" label="Update" onClick={() => setModal({ type: "edit", row: o })} />
//                     )}
//                     {OPEN_CLIENT.includes(o.status) && (
//                         <>
//                             <IconBtn icon="bx-package" label="Deliver" onClick={() => setModal({ type: "deliver", row: o })} />
//                             <IconBtn icon="bx-x" label="Cancel order" onClick={() => window.confirm(`Cancel order #${o.id}?`) && cancelClientOrder(o.id)} />
//                         </>
//                     )}
//                 </div>
//             ),
//         },
//     ];

//     const rows = clientOrders.filter(
//         (o) =>
//             `${o.id} ${o.client} ${o.company || ""} ${o.gstNo || ""} ${o.enquiryRef || ""} ${o.productName}`.toLowerCase().includes(search.toLowerCase()) &&
//             (!status || o.status === status),
//     );

//     return (
//         <Page title="Client Orders" permission="client-orders" actions={<Button icon="bx-plus" onClick={() => setModal({ type: "new" })}>Order</Button>}>
//             <FilterBar>
//                 <Input type="search" placeholder="Search order, client, company, GST, item" value={search} onChange={(e) => setSearch(e.target.value)} />
//                 <Select placeholder="All Statuses" options={STATUSES.map((s) => ({ value: s, label: s }))} value={status} onChange={(e) => setStatus(e.target.value)} />
//             </FilterBar>
//             <DataTable columns={columns} rows={rows} emptyText="No orders yet" />

//             {(modal?.type === "new" || (admin && modal?.type === "edit")) && (
//                 <FormModal
//                     title={modal.type === "edit" ? `Update Order #${modal.row.id}` : "New Client Order"}
//                     initial={modal.row}
//                     submitLabel={modal.type === "edit" ? "Update" : "Save"}
//                     fields={[
//                         { name: "client", label: "Client Name", required: true },
//                         { name: "company", label: "Company Name" },
//                         { name: "gstNo", label: "GST No", placeholder: "e.g. 22AAAAA0000A1Z5", maxLength: 15 },
//                         { name: "contact", label: "Client Contact", type: "tel", required: true },
//                         { name: "enquiryRef", label: "Lead Source", options: LEAD_SOURCES.map((s) => ({ value: s, label: s })) },
//                         { name: "productId", label: "Product / Item", required: true, options: inventory.map((p) => ({ value: p.id, label: `${p.name} (stock ${p.qty})` })) },
//                         { name: "qty", label: "Quantity", type: "number", min: 1, required: true },
//                         { name: "dueDate", label: "Delivery Due Date", type: "date", min: modal.type === "edit" ? undefined : today(), required: true },
//                     ]}
//                     onSubmit={(v) => {
//                         const data = { ...v, company: (v.company || "").trim(), gstNo: (v.gstNo || "").trim().toUpperCase() };
//                         return modal.type === "edit" ? updateClientOrder(modal.row.id, data) : createClientOrder(data);
//                     }}
//                     onClose={close}
//                 />
//             )}
//             {modal?.type === "deliver" && row && (
//                 <FormModal
//                     title={`Deliver Order #${row.id} (pending ${row.qty - row.delivered}, stock ${stock(row.productId)})`}
//                     submitLabel="Mark Delivered"
//                     fields={[
//                         { name: "qty", label: "Delivery Qty", type: "number", min: 1, required: true },
//                         { name: "date", label: "Delivery Date", type: "date", max: today(), required: true },
//                     ]}
//                     initial={{ date: today() }}
//                     onSubmit={(v) => deliverClientOrder(row.id, v)}
//                     onClose={close}
//                 />
//             )}
//             {modal?.type === "view" && row && (
//                 <DetailModal
//                     title={`Order #${row.id}`}
//                     rows={[
//                         ["Client", row.client], ["Company", row.company || "-"], ["GST No", row.gstNo || "-"], ["Contact", row.contact],
//                         ["Lead Source", row.enquiryRef || "-"], ["Item", row.productName],
//                         ["Ordered", `${row.qty} ${row.unit}`], ["Delivered", row.delivered], ["Status", row.status], ["Due Date", row.dueDate],
//                         ["Created By", row.createdBy], ["Deliveries", row.deliveries.map((d) => `${d.date}: ${d.qty}`).join(", ")],
//                     ]}
//                     onClose={close}
//                 />
//             )}
//         </Page>
//     );
// }










// Place in: features/stock/pages/OrdersPage.jsx
// Client Orders, on the real API. Delivering reduces Inventory on the server.
import { useState } from "react";
import { clientOrderApi, inventoryApi } from "@/api/services/stock.api";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import { useAsync } from "@/hooks/useAsync";
import { toast } from "@/utils/toast";
import { errorText } from "@/utils/whatsapp";

import { DetailModal, FormModal, IconBtn, Page } from "../components/Modal";
import { CLIENT_STATUSES, LEAD_SOURCES, OPEN_CLIENT, STATUS_TONES, today } from "../stock.constants";

export default function OrdersPage() {
    // orders and items are loaded together, so "In Stock" is fresh after every delivery
    const { data, loading, error, reload } = useAsync(
        () =>
            Promise.all([clientOrderApi.list(), inventoryApi.list()]).then(([o, i]) => ({
                orders: o.orders ?? [],
                isAdmin: Boolean(o.isAdmin),
                inventory: i.inventory ?? [],
            })),
        [],
    );
    const clientOrders = data?.orders ?? [];
    const inventory = data?.inventory ?? [];
    const admin = Boolean(data?.isAdmin);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [modal, setModal] = useState(null);
    const close = () => setModal(null);
    const stock = (productId) => inventory.find((p) => p.id === productId)?.qty ?? 0;
    const row = clientOrders.find((o) => o.id === modal?.row?.id);

    const cancel = async (o) => {
        if (!window.confirm(`Cancel order #${o.orderNo}?`)) return;
        try {
            const d = await clientOrderApi.cancel(o.id);
            toast.success(d?.message ?? "Order cancelled");
            reload();
        } catch (e) {
            toast.error(errorText(e, "Could not cancel the order"));
        }
    };

    const columns = [
        { key: "orderNo", header: "Order #" },
        { key: "client", header: "Client" },
        { key: "company", header: "Company", render: (o) => o.company || "-" },
        { key: "gstNo", header: "GST No", render: (o) => o.gstNo || "-" },
        { key: "enquiryRef", header: "Lead Source", render: (o) => o.enquiryRef || "-" },
        { key: "productName", header: "Item" },
        { key: "qty", header: "Qty", render: (o) => `${o.qty} ${o.unit}` },
        { key: "delivered", header: "Delivered" },
        { key: "stock", header: "In Stock", render: (o) => stock(o.productId) },
        { key: "dueDate", header: "Due Date" },
        { key: "status", header: "Status", render: (o) => <Badge tone={STATUS_TONES[o.status]}>{o.status}</Badge> },
        {
            key: "actions", header: "Actions",
            render: (o) => (
                <div className="flex gap-1">
                    <IconBtn icon="bx-show" label="View" onClick={() => setModal({ type: "view", row: o })} />
                    {admin && o.status !== "Cancelled" && (
                        <IconBtn icon="bx-edit" label="Update" onClick={() => setModal({ type: "edit", row: o })} />
                    )}
                    {OPEN_CLIENT.includes(o.status) && (
                        <>
                            <IconBtn icon="bx-package" label="Deliver" onClick={() => setModal({ type: "deliver", row: o })} />
                            <IconBtn icon="bx-x" label="Cancel order" onClick={() => cancel(o)} />
                        </>
                    )}
                </div>
            ),
        },
    ];

    const rows = clientOrders.filter(
        (o) =>
            `${o.orderNo} ${o.client} ${o.company || ""} ${o.gstNo || ""} ${o.enquiryRef || ""} ${o.productName}`.toLowerCase().includes(search.toLowerCase()) &&
            (!status || o.status === status),
    );

    return (
        <Page title="Client Orders" permission="client-orders" actions={<Button icon="bx-plus" onClick={() => setModal({ type: "new" })}>Order</Button>}>
            <FilterBar>
                <Input type="search" placeholder="Search order, client, company, GST, item" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Select placeholder="All Statuses" options={CLIENT_STATUSES.map((s) => ({ value: s, label: s }))} value={status} onChange={(e) => setStatus(e.target.value)} />
            </FilterBar>
            <DataTable columns={columns} rows={rows} loading={loading} error={error} emptyText="No orders yet" />

            {(modal?.type === "new" || (admin && modal?.type === "edit" && row)) && (
                <FormModal
                    title={modal.type === "edit" ? `Update Order #${row.orderNo}` : "New Client Order"}
                    initial={modal.type === "edit" ? row : {}}
                    submitLabel={modal.type === "edit" ? "Update" : "Save"}
                    fields={[
                        { name: "client", label: "Client Name", required: true },
                        { name: "company", label: "Company Name" },
                        { name: "gstNo", label: "GST No", placeholder: "e.g. 22AAAAA0000A1Z5", maxLength: 15 },
                        { name: "contact", label: "Client Contact", type: "tel", required: true },
                        { name: "enquiryRef", label: "Lead Source", options: LEAD_SOURCES.map((s) => ({ value: s, label: s })) },
                        { name: "productId", label: "Product / Item", required: true, options: inventory.map((p) => ({ value: p.id, label: `${p.name} (stock ${p.qty})` })) },
                        { name: "qty", label: "Quantity", type: "number", min: 1, step: 1, required: true },
                        { name: "dueDate", label: "Delivery Due Date", type: "date", min: modal.type === "edit" ? undefined : today(), required: true },
                    ]}
                    onSubmit={async (v) => {
                        const body = { ...v, company: (v.company || "").trim(), gstNo: (v.gstNo || "").trim().toUpperCase() };
                        const d = modal.type === "edit" ? await clientOrderApi.update(row.id, body) : await clientOrderApi.create(body);
                        toast.success(d?.message ?? "Saved");
                        reload();
                    }}
                    onClose={close}
                />
            )}
            {modal?.type === "deliver" && row && (
                <FormModal
                    title={`Deliver Order #${row.orderNo} (pending ${row.qty - row.delivered}, stock ${stock(row.productId)})`}
                    submitLabel="Mark Delivered"
                    fields={[
                        { name: "qty", label: "Delivery Qty", type: "number", min: 1, max: row.qty - row.delivered, step: 1, required: true },
                        { name: "date", label: "Delivery Date", type: "date", max: today(), required: true },
                    ]}
                    initial={{ date: today() }}
                    onSubmit={async (v) => {
                        const d = await clientOrderApi.deliver(row.id, v);
                        toast.success(d?.message ?? "Delivery saved");
                        reload();
                    }}
                    onClose={close}
                />
            )}
            {modal?.type === "view" && row && (
                <DetailModal
                    title={`Order #${row.orderNo}`}
                    rows={[
                        ["Client", row.client], ["Company", row.company || "-"], ["GST No", row.gstNo || "-"], ["Contact", row.contact],
                        ["Lead Source", row.enquiryRef || "-"], ["Item", row.productName],
                        ["Ordered", `${row.qty} ${row.unit}`], ["Delivered", row.delivered], ["Status", row.status], ["Due Date", row.dueDate],
                        ["Created By", row.createdBy], ["Deliveries", row.deliveries.map((d) => `${d.date}: ${d.qty}`).join(", ")],
                    ]}
                    onClose={close}
                />
            )}
        </Page>
    );
}