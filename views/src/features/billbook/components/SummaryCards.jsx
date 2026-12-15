import { formatINR, percentChange } from "@/utils/billbook";
import { UPCOMING_DAYS } from "../billbook.constants";
import Skeleton from "./Skeleton";

const TONES = {
  green: "bg-success/15 text-success",
  red: "bg-danger/15 text-danger",
  amber: "bg-warning/15 text-warning",
  indigo: "bg-primary-soft text-primary",
};
const entries = (n) => `${n} ${n === 1 ? "entry" : "entries"}`;

/**
 * The 8 dashboard cards (2 per row on phones and tablets, 4 on desktop). cards = dashboard.cards; prevLabel = "Nov 2026"; onOpen(filters) opens the Entries tab.
 * higherIsGood decides the colour of the change: more credit is good, more debit is bad.
 */
export default function SummaryCards({ cards, loading, prevLabel, onOpen }) {
  const net = cards?.net.amount ?? 0;
  const items = [
    { key: "credit", label: "Total Credits", icon: "bx-trending-up", tone: "green", card: cards?.totalCredit, sub: (c) => entries(c.count), higherIsGood: true, filters: { type: "CREDIT" } },
    { key: "debit", label: "Total Debits", icon: "bx-trending-down", tone: "red", card: cards?.totalDebit, sub: (c) => entries(c.count), higherIsGood: false, filters: { type: "DEBIT" } },
    { key: "net", label: "Net Balance", icon: "bx-wallet", tone: net < 0 ? "red" : "green", card: cards?.net, sub: () => "Credits minus debits", higherIsGood: true, amountClass: net < 0 ? "text-danger" : "text-success" },
    // The list filter takes one status, so this opens all credits (unpaid and partly paid are both pending)
    { key: "receivable", label: "Pending Receivables", icon: "bx-time", tone: "amber", card: cards?.pendingReceivables, sub: (c) => `${entries(c.count)} not fully received`, filters: { type: "CREDIT" } },
    { key: "received", label: "Amount Received", icon: "bx-download", tone: "green", card: cards?.received, sub: () => "Paid on credit entries", higherIsGood: true },
    { key: "paid", label: "Amount Paid", icon: "bx-upload", tone: "indigo", card: cards?.paid, sub: () => "Paid on debit entries", higherIsGood: false },
    { key: "upcoming", label: "Upcoming Payments", icon: "bx-calendar", tone: "amber", card: cards?.upcomingPayments, sub: (c) => `Next ${UPCOMING_DAYS} days · ${entries(c.count)}`, filters: { type: "DEBIT", due_within: String(UPCOMING_DAYS) } },
    { key: "due", label: "Due Payments", icon: "bx-error-circle", tone: "red", card: cards?.duePayments, sub: (c) => `Overdue · ${entries(c.count)}`, filters: { type: "DEBIT", overdue: "1" }, amountClass: cards?.duePayments.amount ? "text-danger" : "" },
  ];

  const change = (item) => {
    if (item.card?.prev === undefined) return null;
    const pct = percentChange(item.card.amount, item.card.prev);
    if (pct === null) return <span className="text-xs">No data for the previous period</span>;
    const good = pct === 0 ? null : (pct > 0) === item.higherIsGood;
    return (
      <span className={`text-xs font-medium ${good === null ? "text-text" : good ? "text-success" : "text-danger"}`}>
        {pct > 0 ? "▲" : pct < 0 ? "▼" : "■"} {Math.abs(pct)}% <span className="font-normal text-text">vs {prevLabel}</span>
      </span>
    );
  };

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-label="Summary">
      {items.map((item) => {
        const body = (
          <>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-md text-lg sm:size-10 sm:text-xl ${TONES[item.tone]}`} aria-hidden="true">
                <i className={`bx ${item.icon}`} />
              </span>
              <p className="min-w-0 text-xs leading-tight font-medium sm:text-sm">{item.label}</p>
            </div>
            {loading || !item.card ? (
              <div className="mt-3 space-y-2">
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ) : (
              <div className="mt-3 space-y-1">
                <p className={`truncate text-base font-semibold text-heading sm:text-xl ${item.amountClass ?? ""}`}>{formatINR(item.card.amount)}</p>
                <p className="text-xs">{item.sub(item.card)}</p>
                {change(item)}
              </div>
            )}
          </>
        );
        const className = "card card-body block min-w-0 text-left max-sm:p-3"; // 2 per row on phones: less padding
        return item.filters ? (
          <button key={item.key} type="button" className={`${className} transition hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary/30`} onClick={() => onOpen(item.filters)} aria-label={`${item.label}: open the entries`}>
            {body}
          </button>
        ) : (
          <div key={item.key} className={className}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
