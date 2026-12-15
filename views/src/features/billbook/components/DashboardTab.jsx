import { useState } from "react";
import Button from "@/components/common/Button";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { previousPeriodLabel } from "@/utils/billbook";
import { UPCOMING_DAYS } from "../billbook.constants";
import { selectBillbookAccess, selectBillbookDashboard, selectBillbookDashboardError, selectBillbookDashboardLoading } from "../billbookSelectors";
import { billbookActions as a } from "../billbookSlice";
import AccountBalances from "./AccountBalances";
import CategoryChart from "./CategoryChart";
import DueList from "./DueList";
import PaymentModal from "./PaymentModal";
import SummaryCards from "./SummaryCards";
import TrendChart from "./TrendChart";

// Dashboard tab (state.dashboard, loaded by the saga whenever the period changes). onOpenEntries(filters) switches to the Entries tab.
export default function DashboardTab({ period, onOpenEntries }) {
  const dispatch = useAppDispatch();
  const data = useAppSelector(selectBillbookDashboard);
  const loading = useAppSelector(selectBillbookDashboardLoading);
  const error = useAppSelector(selectBillbookDashboardError);
  const access = useAppSelector(selectBillbookAccess);
  const [paying, setPaying] = useState(null);
  const stale = loading && data; // keep the old figures visible (dimmed) while reloading

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          Figures for <span className="font-medium text-heading">{data?.period?.label ?? "the selected period"}</span>
        </p>
        <Button variant="icon" icon="bx-refresh" title="Refresh" aria-label="Refresh dashboard" disabled={loading} onClick={() => dispatch(a.fetchDashboard())} />
      </div>

      {error && !data ? (
        <ErrorMessage message={error} />
      ) : (
        <div className={`space-y-6 transition-opacity ${stale ? "opacity-60" : ""}`}>
          <SummaryCards cards={data?.cards} loading={loading && !data} prevLabel={previousPeriodLabel(period)} onOpen={onOpenEntries} />

          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <TrendChart trend={data?.trend} loading={loading} />
            </div>
            <CategoryChart byCategory={data?.byCategory} loading={loading} onOpen={(categoryId, type) => onOpenEntries({ type, category_id: String(categoryId) })} />
          </div>

          <div className={`grid grid-cols-1 items-start gap-6 ${access.isAdmin ? "lg:grid-cols-2 xl:grid-cols-3" : "lg:grid-cols-2"}`}>
            <DueList
              title="Upcoming Payments"
              icon="bx-calendar"
              rows={data?.upcoming}
              loading={loading}
              emptyText="No upcoming payments."
              onPay={setPaying}
              onViewAll={() => onOpenEntries({ type: "DEBIT", due_within: String(UPCOMING_DAYS) })}
            />
            <DueList
              title="Overdue"
              icon="bx-error-circle"
              rows={data?.overdue}
              loading={loading}
              overdue
              emptyText="Nothing overdue."
              onPay={setPaying}
              onViewAll={() => onOpenEntries({ type: "DEBIT", overdue: "1" })}
            />
            {access.isAdmin && data && <AccountBalances accounts={data.accounts ?? []} />}
          </div>
        </div>
      )}

      {paying && <PaymentModal entry={paying} onClose={() => setPaying(null)} />}
    </div>
  );
}
