// import { FormModal } from "./Modal";
// import { UNITS, createPurchaseOrder, today, updatePurchaseOrder, useStore } from "./stockDummyData";

// // New order: everyone allowed. Update (order passed): Admin only.
// export default function PurchaseOrderForm({ type, order, onClose }) {
//     const isMfr = type === "manufacturer";
//     const key = isMfr ? "manufacturerOrders" : "supplierOrders";
//     const store = useStore();
//     const parties = store[isMfr ? "manufacturers" : "suppliers"].filter((p) => p.status === "Active" || p.id === order?.partyId);
//     const noun = isMfr ? "Manufacturer" : "Supplier";
//     const fields = [
//         { name: "partyId", label: noun, required: true, options: parties.map((p) => ({ value: p.id, label: p.name })) },
//         { name: "productId", label: "Product / Item", required: true, options: store.inventory.map((p) => ({ value: p.id, label: `${p.name} (${p.unit})` })) },
//         { name: "qty", label: "Quantity", type: "number", min: 1, required: true },
//         { name: "expectedDate", label: "Required By", type: "date", min: order ? undefined : today(), required: true },
//         // price fields only on Admin update, employees never see them
//         ...(order
//             ? [
//                 { name: "price", label: "Price (₹)", type: "number", min: 0, required: true },
//                 { name: "priceUnit", label: "Price Per", options: UNITS, required: true },
//                 { name: "packSize", label: "Qty in one price unit", type: "number", min: 1, required: true },
//             ]
//             : []),
//         { name: "notes", label: "Notes", full: true },
//     ];
//     return (
//         <FormModal
//             title={order ? `Update Order #${order.id}` : `Make ${noun} Order`}
//             submitLabel={order ? "Update" : "Make Order"}
//             fields={fields}
//             initial={order}
//             onSubmit={(v) => (order ? updatePurchaseOrder(key, order.id, v) : createPurchaseOrder(key, v))}
//             onClose={onClose}
//         />
//     );
// }





// Place in: features/stock/components/PurchaseOrderForm.jsx
// New order (everyone with the permission) or, when `order` is passed, Admin update (price fields included).
// It loads its own party / item lists, so it also works from the Suppliers and Manufacturers pages.
import { inventoryApi, manufacturerApi, purchaseOrderApi, supplierApi } from "@/api/services/stock.api";
import Loader from "@/components/common/Loader";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { toast } from "@/utils/toast";
import { ITEM_UNITS, today } from "../stock.constants";
import { FormModal, Modal } from "./Modal";

export default function PurchaseOrderForm({ type, order, onClose, onSaved }) {
    const isMfr = type === "manufacturer";
    const noun = isMfr ? "Manufacturer" : "Supplier";
    const api = purchaseOrderApi(type);
    const partyApi = isMfr ? manufacturerApi : supplierApi;
    const title = order ? `Update Order #${order.orderNo}` : `Make ${noun} Order`;

    const { data, error } = useAsync(
        () =>
            Promise.all([partyApi.list(), inventoryApi.list()]).then(([p, i]) => ({
                parties: p[isMfr ? "manufacturers" : "suppliers"] ?? [],
                items: i.inventory ?? [],
            })),
        [type],
    );

    if (!data) {
        return <Modal title={title} onClose={onClose}>{error ? <ErrorMessage message={error} /> : <Loader />}</Modal>;
    }

    const parties = data.parties.filter((p) => p.status === "Active" || p.id === order?.partyId);
    const fields = [
        { name: "partyId", label: noun, required: true, options: parties.map((p) => ({ value: p.id, label: p.name })) },
        { name: "productId", label: "Product / Item", required: true, options: data.items.map((p) => ({ value: p.id, label: `${p.name} (${p.unit})` })) },
        { name: "qty", label: "Quantity", type: "number", min: 1, step: 1, required: true },
        { name: "expectedDate", label: "Required By", type: "date", min: order ? undefined : today(), required: true },
        // price fields only on Admin update. The server never sends the price to other users.
        ...(order
            ? [
                { name: "price", label: "Price (₹)", type: "number", min: 0.01, step: "any", required: true },
                { name: "priceUnit", label: "Price Per", options: ITEM_UNITS, required: true },
                { name: "packSize", label: "Qty in one price unit", type: "number", min: 1, step: 1, required: true },
            ]
            : []),
        { name: "notes", label: "Notes", full: true },
    ];

    return (
        <FormModal
            title={title}
            submitLabel={order ? "Update" : "Make Order"}
            fields={fields}
            initial={order}
            onSubmit={async (v) => {
                const d = order ? await api.update(order.id, v) : await api.create(v);
                toast.success(d?.message ?? "Saved");
                onSaved?.();
            }}
            onClose={onClose}
        />
    );
}