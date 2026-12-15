import { ledgerApi } from "@/api/services/ledger.api";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/feedback/EmptyState";
import { useAsync } from "@/hooks/useAsync";
import LedgerTab from "../ledger/LedgerTab";

// Daily Expenses Management: the personal party ledger and daily expenses, on its own page under Management.
// Private: the server answers 403 to everyone except master admins, and this page then shows a lock message.
export default function DailyExpensesPage() {
  const { data: owner, loading } = useAsync(() => ledgerApi.access().then(() => true, () => false), [], null);

  return (
    <>
      <section className="relative overflow-hidden rounded-xl bg-linear-to-r from-indigo-600 via-blue-600 to-cyan-500 px-6 py-6 text-white shadow-lg">
        <span className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-white/10" aria-hidden="true" />
        <span className="pointer-events-none absolute right-24 -bottom-14 size-32 rounded-full bg-white/10" aria-hidden="true" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/20 text-2xl backdrop-blur" aria-hidden="true">
            <i className="bx bx-wallet-alt" />
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="text-xl font-semibold text-white">Daily Expenses Management</h4>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-medium backdrop-blur">
            <i className="bx bx-lock-alt" aria-hidden="true" /> Private
          </span>
        </div>
      </section>

      {loading || owner === null ? (
        <Loader />
      ) : !owner ? (
        <section className="card">
          <EmptyState icon="bx-lock-alt" message="Daily Expenses Management is private to the owner." />
        </section>
      ) : (
        <section className="card p-4 sm:p-5">
          <LedgerTab />
        </section>
      )}
    </>
  );
}
