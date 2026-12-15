import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import { formatDay, formatINR } from "@/utils/billbook";
import Skeleton from "./Skeleton";

/**
 * Upcoming or overdue debit payments (dashboard.upcoming / dashboard.overdue).
 * overdue = show the red "N days overdue" badge. onPay(row) opens the payment dialog; onViewAll() opens the Entries tab.
 */
export default function DueList({ title, icon, rows, loading, overdue = false, emptyText, onPay, onViewAll }) {
  return (
    <section className="card min-w-0" aria-label={title}>
      <div className="card-header">
        <h5 className="flex items-center gap-2 text-base">
          <i className={`bx ${icon} ${overdue ? "text-danger" : "text-warning"}`} aria-hidden="true" /> {title}
        </h5>
        <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={onViewAll}>
          View all <span aria-hidden="true">→</span>
        </button>
      </div>
      <div className="card-body">
        {loading && !rows ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : !rows?.length ? (
          <p className="py-6 text-center text-sm">{emptyText}</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-heading">{r.party_name || "N/A"}</p>
                  <p className="text-xs">
                    {r.entry_no} · Due {formatDay(r.due_date)}
                    {r.category ? ` · ${r.category}` : ""}
                  </p>
                  {overdue && (
                    <span className="mt-1 inline-block">
                      <Badge tone="danger">
                        {r.days_overdue} day{r.days_overdue === 1 ? "" : "s"} overdue
                      </Badge>
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-sm font-semibold whitespace-nowrap text-heading tabular-nums">{formatINR(r.balance)}</span>
                  <Button size="sm" variant="outline" icon="bx-wallet" onClick={() => onPay(r)} aria-label={`Add payment to ${r.entry_no}`}>
                    Add payment
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
