import Badge from "@/components/common/Badge";

// card dabane par us type ka apply form khulta hai
export default function LeaveBalanceCards({ balances, onApply }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {balances.map((row) => (
        <button key={row.leaveTypeId} type="button" className="card p-4 text-left hover:ring-2 hover:ring-primary/40" onClick={() => onApply(row.leaveTypeId)}>
          <span className="flex items-center justify-between gap-2">
            <span className="font-semibold text-heading">
              {row.code} <span className="font-normal text-text">{row.name}</span>
            </span>
            {!row.isPaid && <Badge tone="warning">Unpaid</Badge>}
          </span>
          <span className="mt-2 block text-3xl font-semibold text-primary">{row.isPaid ? Number(row.available) : "—"}</span>
          <span className="block text-xs uppercase">Available</span>
          <span className="mt-2 block text-xs">
            Used {Number(row.used)} · Pending {Number(row.pending)} · Closing {Number(row.closing)}
          </span>
        </button>
      ))}
    </div>
  );
}
