
import { FormModal } from "./Modal";
import { createPurchaseOrder, today, useStore } from "./stockDummyData";

export default function PurchaseOrderForm({ type, onClose }) {
    const isMfr = type === "manufacturer";
    const store = useStore();
    const parties = store[isMfr ? "manufacturers" : "suppliers"].filter((p) => p.status === "Active");
    const noun = isMfr ? "Manufacturer" : "Supplier";
    const fields = [
        { name: "partyId", label: noun, required: true, options: parties.map((p) => ({ value: p.id, label: p.name })) },
        // no price here on purpose: employees must not see it
        { name: "productId", label: "Product / Item", required: true, options: store.inventory.map((p) => ({ value: p.id, label: `${p.name} (${p.unit})` })) },
        { name: "qty", label: "Quantity", type: "number", min: 1, required: true },
        { name: "expectedDate", label: "Required By", type: "date", min: today(), required: true },
        { name: "notes", label: "Notes", full: true },
    ];
    return (
        <FormModal
            title={`Make ${noun} Order`}
            submitLabel="Send for Approval"
            fields={fields}
            onSubmit={(v) => createPurchaseOrder(isMfr ? "manufacturerOrders" : "supplierOrders", v)}
            onClose={onClose}
        />
    );
}