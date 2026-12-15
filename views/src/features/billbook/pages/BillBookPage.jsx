import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { billbookApi } from "@/api/services/billbook.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/feedback/EmptyState";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { filtersFromSearch, filtersToSearch, periodFromSearch, periodLabel, periodToSearch } from "@/utils/billbook";
import { BILLBOOK_TABS } from "../billbook.constants";
import { buildQuery } from "../billbookSaga";
import { selectBillbookAccess, selectBillbookFilters } from "../billbookSelectors";
import { billbookActions as a, EMPTY_FILTERS } from "../billbookSlice";
import BillBookTabs from "../components/BillBookTabs";
import DashboardTab from "../components/DashboardTab";
import EntriesTab from "../components/EntriesTab";
import EntryFormModal from "../components/EntryFormModal";
import PeriodFilter from "../components/PeriodFilter";
import SettingsTab from "../components/SettingsTab";

// Bill Book Management: header (period + actions), period filter and the Dashboard / Entries / Settings tabs.
// The period, the entry filters and the tab live in the URL, so a refresh or a shared link keeps them.
export default function BillBookPage() {
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const access = useAppSelector(selectBillbookAccess);
  const stateFilters = useAppSelector(selectBillbookFilters);
  const [form, setForm] = useState(null); // { entry, type } while the entry form is open

  const urlKey = searchParams.toString();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const period = useMemo(() => periodFromSearch(searchParams), [urlKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filters = useMemo(() => filtersFromSearch(searchParams), [urlKey]);
  const periodText = JSON.stringify(period);
  const filtersText = JSON.stringify(filters);
  const tabs = BILLBOOK_TABS.filter((t) => !t.adminOnly || access.isAdmin);
  const tab = tabs.some((t) => t.id === searchParams.get("tab")) ? searchParams.get("tab") : "dashboard";
  const ready = access.loaded && !access.denied;

  useEffect(() => {
    dispatch(a.fetchAccess());
    dispatch(a.fetchCategories());
    dispatch(a.fetchAccounts());
  }, [dispatch]);

  // URL filters -> state; only the keys that changed, so the saga debounces "q" only while typing
  useEffect(() => {
    if (!ready) return;
    const next = JSON.parse(filtersText);
    const changed = Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== (stateFilters[key] ?? "")));
    if (Object.keys(changed).length) dispatch(a.setFilters(changed));
    // stateFilters is read, not watched: the URL is the source of truth
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, ready, filtersText]);

  // URL period -> state (reloads entries + dashboard); only once access is known, so a user without it gets no 403 toasts
  useEffect(() => {
    if (ready) dispatch(a.setPeriod(JSON.parse(periodText)));
  }, [dispatch, ready, periodText]);

  // Rebuilds the whole query string, so no stale key (e.g. month after switching to year) stays behind
  const writeUrl = ({ nextPeriod = period, nextTab = tab, nextFilters = filters } = {}, options) => {
    const next = { ...periodToSearch(nextPeriod), ...filtersToSearch(nextFilters) };
    if (nextTab !== "dashboard") next.tab = nextTab; // the default tab keeps the URL short
    setSearchParams(next, options);
  };
  const changeFilters = (patch) => writeUrl({ nextFilters: { ...filters, ...patch } }, { replace: true });
  const resetFilters = () => writeUrl({ nextFilters: EMPTY_FILTERS }, { replace: true });
  // Dashboard card / chart / list -> the Entries tab with only these filters
  const openEntries = (patch) => writeUrl({ nextTab: "entries", nextFilters: { ...EMPTY_FILTERS, ...patch } });

  if (!access.loaded) return <Loader />;
  if (access.denied)
    return (
      <Card title="Bill Book Management" bodyClassName="">
        <EmptyState icon="bx-lock-alt" message="You do not have access to Bill Book. Contact your administrator." />
      </Card>
    );

  return (
    <>
      <Card
        title={
          <span className="flex flex-wrap items-baseline gap-x-2">
            Bill Book Management
            <span className="text-sm font-normal text-text">{periodLabel(period)}</span>
          </span>
        }
        actions={
          <>
            <Button variant="danger" icon="bx-minus-circle" onClick={() => setForm({ entry: null, type: "DEBIT" })}>
              Add Debit
            </Button>
            <Button variant="success" icon="bx-plus-circle" onClick={() => setForm({ entry: null, type: "CREDIT" })}>
              Add Credit
            </Button>
            <a className="btn btn-outline" href={billbookApi.exportUrl(buildQuery(period, filters))}>
              <i className="bx bx-export" aria-hidden="true" /> Export
            </a>
          </>
        }
      >
        <PeriodFilter key={period.period} value={period} onChange={(p) => writeUrl({ nextPeriod: p })} />
      </Card>

      <section className="card">
        <BillBookTabs tabs={tabs} active={tab} onChange={(id) => writeUrl({ nextTab: id })} />
        <div className="p-5">
          {tab === "dashboard" && <DashboardTab period={period} onOpenEntries={openEntries} />}
          {tab === "entries" && <EntriesTab filters={filters} onFilters={changeFilters} onResetFilters={resetFilters} onEdit={(entry) => setForm({ entry, type: entry.type })} />}
          {tab === "settings" && <SettingsTab periodLabel={periodLabel(period)} />}
        </div>
      </section>

      {form && <EntryFormModal open entry={form.entry} type={form.type} onClose={() => setForm(null)} />}
    </>
  );
}
