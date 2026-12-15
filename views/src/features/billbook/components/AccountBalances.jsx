import { formatINR } from "@/utils/billbook";

const ICONS = { CASH: "bx-money", BANK: "bxs-bank", UPI: "bx-mobile-alt", CARD: "bx-credit-card", OTHER: "bx-wallet" };

// Admin only: balance of every Active account as of today (opening balance + received - paid, all dates)
export default function AccountBalances({ accounts }) {
  const total = accounts.reduce((sum, acc) => sum + acc.balance, 0);
  return (
    <section className="card min-w-0" aria-label="Account balances">
      <div className="card-header">
        <h5 className="text-base">Account balances</h5>
        <span className="text-xs">As of today</span>
      </div>
      <div className="card-body">
        {!accounts.length ? (
          <p className="py-6 text-center text-sm">No active accounts.</p>
        ) : (
          <ul className="divide-y divide-border">
            {accounts.map((acc) => (
              <li key={acc.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-lg text-primary" aria-hidden="true">
                  <i className={`bx ${ICONS[acc.type] ?? ICONS.OTHER}`} />
                </span>
                <span className="min-w-0 flex-1 truncate text-heading">{acc.name}</span>
                <span className={`font-medium whitespace-nowrap tabular-nums ${acc.balance < 0 ? "text-danger" : "text-heading"}`}>{formatINR(acc.balance)}</span>
              </li>
            ))}
            <li className="flex items-center justify-between pt-2.5 font-semibold">
              <span className="text-heading">Total</span>
              <span className={`whitespace-nowrap tabular-nums ${total < 0 ? "text-danger" : "text-heading"}`}>{formatINR(total)}</span>
            </li>
          </ul>
        )}
      </div>
    </section>
  );
}
