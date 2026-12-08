import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import { leadApi } from "@/api/services/sales.api";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { formatDate, titleCase, toDateInput } from "@/utils/formatters";
import InvoiceLines, { lineTotal } from "../components/InvoiceLines";

const VENDOR_FIELDS = [
  { key: "description", label: "Description" },
  { key: "quantity", label: "Qty", type: "number" },
  { key: "rate", label: "Rate (₹)", type: "number" },
];
const HOTEL_FIELDS = [
  { key: "description", label: "Description" },
  { key: "quantity", label: "Rooms", type: "number" },
  { key: "nights", label: "Nights", type: "number" },
  { key: "rate", label: "Rate (₹)", type: "number" },
];
const money = (value) => `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

async function loadInvoice(id) {
  const lead = await leadApi.byId(id);
  const client = await clientApi.byId(lead.client_id);
  return { lead, client };
}

export default function InvoicePage() {
  const [params] = useSearchParams();
  const id = params.get("id");
  const { data, loading, error } = useAsync(() => loadInvoice(id), [id]);
  const [vendors, setVendors] = useState([{ description: "", quantity: 1, rate: "" }]);
  const [hotels, setHotels] = useState([{ description: "2 Nights / 3 Days Stay", quantity: 1, nights: 2, rate: "" }]);
  const [gst, setGst] = useState(18);

  if (loading) return <Loader />;
  if (!data) return <ErrorMessage message={error || "Lead not found. Open this page from an accepted quotation."} />;

  const { lead, client } = data;
  const subtotal = vendors.reduce((sum, row) => sum + lineTotal(row), 0) + hotels.reduce((sum, row) => sum + lineTotal(row), 0);
  const tax = (subtotal * gst) / 100;

  return (
    <article className="card card-body mx-auto w-full max-w-4xl space-y-6">
      <header className="flex flex-wrap justify-between gap-4 border-b border-border pb-4">
        <div>
          <h4 className="text-lg">Event Masters Pvt. Ltd.</h4>
          <p>123 Event Street, Mumbai, Maharashtra - 400001</p>
          <p>Phone: (022) 1234-5678 · info@eventmasters.com</p>
        </div>
        <div className="text-right">
          <h4 className="text-lg">INVOICE</h4>
          <p>Lead #{lead.id}</p>
          <p>Date: {formatDate(toDateInput())}</p>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <span className="label">Bill To</span>
          <p className="font-medium text-heading">{client.clientName}</p>
          <p>{[client.address1, client.address2, client.city, client.postalCode].filter(Boolean).join(", ")}</p>
          <p>{[client.phoneNumber, client.email].filter(Boolean).join(" · ")}</p>
          {client.gstNumber && <p>GST: {client.gstNumber}</p>}
        </div>
        <div>
          <span className="label">Event</span>
          <p>{titleCase(lead.event_type)} at {lead.venue || "N/A"}</p>
          <p>Date: {formatDate(lead.event_date)}</p>
          <p>Guests: {lead.people_count || "N/A"}</p>
        </div>
      </div>

      <InvoiceLines title="Vendor Services" fields={VENDOR_FIELDS} rows={vendors} onChange={setVendors} blank={{ description: "", quantity: 1, rate: "" }} money={money} />
      <InvoiceLines title="Hotel Accommodation" fields={HOTEL_FIELDS} rows={hotels} onChange={setHotels} blank={{ description: "", quantity: 1, nights: 1, rate: "" }} money={money} />

      <dl className="ml-auto grid w-full max-w-xs grid-cols-2 gap-2 text-right">
        <dt>Subtotal</dt>
        <dd>{money(subtotal)}</dd>
        <dt>
          GST{" "}
          <select className="input inline w-auto py-0.5" aria-label="GST rate" value={gst} onChange={(e) => setGst(Number(e.target.value))}>
            {[0, 5, 12, 18].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
          </select>
        </dt>
        <dd>{money(tax)}</dd>
        <dt className="font-semibold text-heading">Grand Total</dt>
        <dd className="font-semibold text-heading">{money(subtotal + tax)}</dd>
      </dl>

      <div>
        <h6 className="mb-1">Terms &amp; Conditions</h6>
        <ul className="list-disc pl-5">
          <li>50% advance payment is required to confirm the booking.</li>
          <li>The balance is payable 7 days before the event.</li>
          <li>Cancellations with 30 days notice receive a full refund.</li>
        </ul>
      </div>
      <p className="pt-10 text-right">____________________<br />Authorised Signatory</p>

      <div className="no-print flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled title="Not available: the backend has no invoice endpoint">Save Draft</Button>
        <Button variant="outline" disabled title="Not available: the backend has no invoice endpoint">Send Email</Button>
        <Button icon="bx-printer" onClick={() => window.print()}>Print</Button>
      </div>
    </article>
  );
}
