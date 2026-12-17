import { FormModal } from "./Modal";
import { UNITS, createPurchaseOrder, today, updatePurchaseOrder, useStore } from "./stockDummyData";

// New order: everyone allowed. Update (order passed): Admin only.
export default function PurchaseOrderForm({ type, order, onClose }) {
    const isMfr = type === "manufacturer";
    const key = isMfr ? "manufacturerOrders" : "supplierOrders";
    const store = useStore();
    const parties = store[isMfr ? "manufacturers" : "suppliers"].filter((p) => p.status === "Active" || p.id === order?.partyId);
    const noun = isMfr ? "Manufacturer" : "Supplier";
    const fields = [
        { name: "partyId", label: noun, required: true, options: parties.map((p) => ({ value: p.id, label: p.name })) },
        { name: "productId", label: "Product / Item", required: true, options: store.inventory.map((p) => ({ value: p.id, label: `${p.name} (${p.unit})` })) },
        { name: "qty", label: "Quantity", type: "number", min: 1, required: true },
        { name: "expectedDate", label: "Required By", type: "date", min: order ? undefined : today(), required: true },
        // price fields only on Admin update, employees never see them
        ...(order
            ? [
                { name: "price", label: "Price (₹)", type: "number", min: 0, required: true },
                { name: "priceUnit", label: "Price Per", options: UNITS, required: true },
                { name: "packSize", label: "Qty in one price unit", type: "number", min: 1, required: true },
            ]
            : []),
        { name: "notes", label: "Notes", full: true },
    ];
    return (
        <FormModal
            title={order ? `Update Order #${order.id}` : `Make ${noun} Order`}
            submitLabel={order ? "Update" : "Make Order"}
            fields={fields}
            initial={order}
            onSubmit={(v) => (order ? updatePurchaseOrder(key, order.id, v) : createPurchaseOrder(key, v))}
            onClose={onClose}
        />
    );
}