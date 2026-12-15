import { useEffect } from "react";
import DetailList from "@/components/common/DetailList";
import Loader from "@/components/common/Loader";
import Modal from "@/components/common/Modal";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatDateTime } from "@/utils/formatters";
import { formatDay, formatINR } from "@/utils/billbook";
import { FIELD_LABELS, LOG_ACTIONS, MONEY_FIELDS, PARTY_TYPES, STATUS_LABELS } from "../billbook.constants";
import { selectBillbookAccounts, selectBillbookCategories, selectBillbookEntryDetail, selectBillbookEntryDetailLoading } from "../billbookSelectors";
import { billbookActions as a } from "../billbookSlice";
import { CategoryName, StatusBadge, TypeBadge } from "./EntryBadges";

const DATE_FIELDS = ["entry_date", "payment_date", "due_date"];
const money = (v) => formatINR(v).replace("Rs ", "");

// One entry: every field in two columns, the attachment and the change history
export default function EntryDetailModal({ id, onClose }) {
  const dispatch = useAppDispatch();
  const entry = useAppSelector(selectBillbookEntryDetail);
  const loading = useAppSelector(selectBillbookEntryDetailLoading);
  const categories = useAppSelector(selectBillbookCategories);
  const accounts = useAppSelector(selectBillbookAccounts);

  useEffect(() => {
    dispatch(a.fetchEntryDetail(id));
    return () => dispatch(a.clearEntryDetail());
  }, [dispatch, id]);

  // A logged value as text: money with 2 decimals, dates as "14 Dec 2026", ids as names
  const show = (field, value) => {
    if (value === null || value === undefined || value === "") return "—";
    if (MONEY_FIELDS.includes(field)) return money(value);
    if (DATE_FIELDS.includes(field)) return formatDay(value);
    if (field === "category_id") return categories.find((c) => String(c.id) === String(value))?.name ?? `#${value}`;
    if (field === "account_id") return accounts.find((acc) => String(acc.id) === String(value))?.name ?? `#${value}`;
    if (field === "payment_status") return STATUS_LABELS[value] ?? value;
    if (field === "type") return value === "CREDIT" ? "Credit" : "Debit";
    return String(value);
  };

  const party = entry ? `${entry.party_name ?? ""}${entry.party_type ? ` (${PARTY_TYPES.find((p) => p.value === entry.party_type)?.label})` : ""}` : "";

  return (
    <Modal open title={entry ? `Entry ${entry.entry_no}` : "Entry"} onClose={onClose} size="max-w-3xl">
      {loading || !entry ? (
        <Loader />
      ) : (
        <div className="space-y-6">
          <DetailList
            className="grid-cols-1 sm:grid-cols-2"
            items={[
              ["Entry no", entry.entry_no],
              ["Type", <TypeBadge key="t" type={entry.type} />],
              ["Date", formatDay(entry.entry_date)],
              ["Category", <CategoryName key="c" category={entry.category} />],
              ["Party", party],
              ["Account", entry.account?.name],
              ["Amount", formatINR(entry.amount)],
              ["Tax", formatINR(entry.tax_amount)],
              ["Total", formatINR(entry.total_amount)],
              ["Paid", formatINR(entry.paid_amount)],
              ["Balance", formatINR(entry.balance)],
              ["Status", <StatusBadge key="s" status={entry.payment_status} />],
              ["Payment date", formatDay(entry.payment_date)],
              ["Due date", formatDay(entry.due_date)],
              ["Bill no", entry.bill_no],
              ["Reference no", entry.reference_no],
              ["Description", entry.description],
              [
                "Attachment",
                entry.attachment ? (
                  <a key="f" className="text-primary" href={`/MyUploads/${entry.attachment}`} target="_blank" rel="noreferrer">
                    <i className="bx bx-paperclip" aria-hidden="true" /> Open file
                  </a>
                ) : null,
              ],
              ["Notes", entry.notes],
              ["Created by", entry.created_by],
            ]}
          />

          <section aria-label="History">
            <h6 className="mb-2 text-sm font-semibold text-heading">History</h6>
            {!entry.logs?.length ? (
              <p className="text-xs">No history yet.</p>
            ) : (
              <ol className="space-y-3 border-l-2 border-border pl-4">
                {entry.logs.map((log) => (
                  <li key={log.id}>
                    <p className="text-sm">
                      <span className="font-medium text-heading">{LOG_ACTIONS[log.action] ?? log.action}</span> by {log.done_by || "—"}
                      <span className="text-xs"> · {formatDateTime(log.createdAt)}</span>
                    </p>
                    {log.changes && (
                      <ul className="mt-1 space-y-0.5 text-xs">
                        {Object.entries(log.changes).map(([field, [before, after]]) => (
                          <li key={field}>
                            {FIELD_LABELS[field] ?? field}: {show(field, before)} -&gt; {show(field, after)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
