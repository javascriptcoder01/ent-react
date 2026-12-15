import Badge from "@/components/common/Badge";
import { formatRupee } from "@/utils/billbook";
import { ENTRY_TYPES, IN_CLASS, NEGATIVE_CLASS, OUT_CLASS, PARTY_STATUSES, STATUS_TONES } from "./ledger.constants";

export const TypeChip = ({ type }) => (
  <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${ENTRY_TYPES[type]?.className ?? ""}`}>{ENTRY_TYPES[type]?.short ?? type}</span>
);

export const PartyStatus = ({ status }) => <Badge tone={STATUS_TONES[status]}>{PARTY_STATUSES.find((s) => s.value === status)?.label ?? status}</Badge>;

/** Amount of an entry with its sign and colour: +₹50,000 (blue) / -₹10,000 (rust) */
export function EntryAmount({ entry }) {
  const meta = ENTRY_TYPES[entry.type];
  const color = entry.is_void ? "text-text line-through" : entry.type === "PAYMENT_IN" ? IN_CLASS : entry.type === "EXPENSE" ? OUT_CLASS : NEGATIVE_CLASS;
  return <span className={`font-medium whitespace-nowrap tabular-nums ${color}`}>{meta.sign}{formatRupee(entry.amount)}</span>;
}

/** Cash position: red when my own money is in (negative) */
export const Cash = ({ value }) => <span className={`whitespace-nowrap tabular-nums ${value < 0 ? `${NEGATIVE_CLASS} font-medium` : ""}`}>{formatRupee(value)}</span>;

/** "Balance due" or "Advance / Credit" for a party / running row */
export function DueCell({ due, advance }) {
  if (advance > 0) return <span className={`whitespace-nowrap tabular-nums ${IN_CLASS}`}>{formatRupee(advance)} advance</span>;
  return <span className="whitespace-nowrap tabular-nums">{formatRupee(due)}</span>;
}

/** What an entry is about: expense name / paid to, or the party */
export function EntryDetails({ entry, showParty = true }) {
  const main = entry.type === "EXPENSE" ? entry.expense_name : ENTRY_TYPES[entry.type].label;
  const sub = [entry.paid_to && `Paid to ${entry.paid_to}`, showParty && (entry.party_name ?? (entry.type === "EXPENSE" ? "General expense" : null))].filter(Boolean).join(" · ");
  return (
    <span className="block min-w-36">
      <span className={`block ${entry.is_void ? "text-text line-through" : "text-heading"}`}>{main}</span>
      {sub && <span className="text-xs">{sub}</span>}
      {entry.is_void && <span className="block text-xs font-medium text-danger">Void</span>}
    </span>
  );
}

const CARD_TONES = {
  in: { box: "from-blue-50 to-indigo-100/70 border-blue-100", value: IN_CLASS, icon: "from-blue-600 to-indigo-600" },
  out: { box: "from-orange-50 to-amber-100/70 border-orange-100", value: OUT_CLASS, icon: "from-[#b7410e] to-orange-500" },
  negative: { box: "from-rose-50 to-red-100/70 border-red-100", value: NEGATIVE_CLASS, icon: "from-red-600 to-rose-500" },
  plain: { box: "from-slate-50 to-indigo-50 border-slate-100", value: "text-heading", icon: "from-indigo-500 to-violet-500" },
};

/** Summary card on a soft gradient: icon, label, amount, small note; tone = in | out | negative | plain */
export function MoneyCard({ label, value, note, tone = "plain", icon = "bx-rupee" }) {
  const t = CARD_TONES[tone];
  return (
    <div className={`min-w-0 rounded-xl border bg-linear-to-br p-4 shadow-sm transition hover:shadow-md max-sm:p-3 ${t.box}`}>
      <div className="flex items-start gap-2.5">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-br text-base text-white shadow-sm ${t.icon}`} aria-hidden="true">
          <i className={`bx ${icon}`} />
        </span>
        <p className="min-w-0 pt-1 text-xs leading-tight font-semibold tracking-wide uppercase">{label}</p>
      </div>
      <p className={`mt-2 text-lg font-bold break-words sm:text-xl ${t.value}`}>{formatRupee(value)}</p>
      {note && <p className="mt-0.5 text-xs">{note}</p>}
    </div>
  );
}

