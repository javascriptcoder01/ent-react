import { formatINR } from "@/utils/billbook";

const tile = (label, value, className = "text-heading") => (
  <div key={label} className="min-w-0 rounded-md border border-border bg-body/40 px-4 py-3">
    <p className="text-xs tracking-wide uppercase">{label}</p>
    <p className={`mt-1 truncate text-lg font-semibold ${className}`}>{value}</p>
  </div>
);

// Totals for the current period + filters (state.totals from GET /entries)
export default function TotalsStrip({ totals }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Totals">
      {tile("Credit", formatINR(totals.credit), "text-success")}
      {tile("Debit", formatINR(totals.debit), "text-danger")}
      {tile("Net", formatINR(totals.net), totals.net < 0 ? "text-danger" : "text-success")}
      {tile("Paid", formatINR(totals.paid))}
      {tile("Unpaid balance", formatINR(totals.unpaidBalance), totals.unpaidBalance > 0 ? "text-warning" : "text-heading")}
      {tile("Entries", totals.count)}
    </div>
  );
}
