import Button from "@/components/common/Button";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import { ENTRY_TYPES, PARTY_TYPES, PAYMENT_STATUSES, UPCOMING_DAYS } from "../billbook.constants";

// Filters of the Entries tab. onChange(patch) — the page keeps them in the URL and reloads page 1.
export default function EntryFilters({ filters, categories, accounts, onChange, onReset }) {
  const set = (key) => (e) => onChange({ [key]: e.target.value });
  const categoryOptions = categories
    .filter((c) => !filters.type || c.type === filters.type)
    .map((c) => ({ value: String(c.id), label: `${c.name}${c.status === "Inactive" ? " (inactive)" : ""}` }));
  const accountOptions = accounts.map((a) => ({ value: String(a.id), label: a.name }));
  const active = Object.values(filters).some(Boolean);

  // "Overdue only" and "Due in 7 days" are "as of today" and exclusive
  const toggle = (key, value) => onChange({ overdue: "", due_within: "", ...(filters[key] ? {} : { [key]: value }) });
  const toggleClass = (on) => `btn btn-sm w-full ${on ? "btn-primary" : "btn-outline"}`;

  return (
    <FilterBar>
      <Select label="Type" placeholder="All types" options={ENTRY_TYPES} value={filters.type} onChange={(e) => onChange({ type: e.target.value, category_id: "" })} />
      <Select label="Category" placeholder="All categories" options={categoryOptions} value={filters.category_id} onChange={set("category_id")} />
      <Select label="Account" placeholder="All accounts" options={accountOptions} value={filters.account_id} onChange={set("account_id")} />
      <Select label="Status" placeholder="All statuses" options={PAYMENT_STATUSES} value={filters.payment_status} onChange={set("payment_status")} />
      <Select label="Party type" placeholder="All parties" options={PARTY_TYPES} value={filters.party_type} onChange={set("party_type")} />
      <Input label="Search" type="search" placeholder="Search party, bill no, entry no" value={filters.q} onChange={set("q")} />
      <div className="flex items-end">
        <button type="button" aria-pressed={Boolean(filters.overdue)} className={toggleClass(filters.overdue)} onClick={() => toggle("overdue", "1")}>
          <i className="bx bx-error-circle" aria-hidden="true" /> Overdue only
        </button>
      </div>
      <div className="flex items-end">
        <button type="button" aria-pressed={Boolean(filters.due_within)} className={toggleClass(filters.due_within)} onClick={() => toggle("due_within", String(UPCOMING_DAYS))}>
          <i className="bx bx-time-five" aria-hidden="true" /> Due in {UPCOMING_DAYS} days
        </button>
      </div>
      <div className="flex items-end">
        <Button variant="outline" size="sm" icon="bx-reset" className="w-full" disabled={!active} onClick={onReset}>
          Reset
        </Button>
      </div>
    </FilterBar>
  );
}
