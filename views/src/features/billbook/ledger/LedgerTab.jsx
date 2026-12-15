import { useRef, useState } from "react";
import { ledgerApi } from "@/api/services/ledger.api";
import Button from "@/components/common/Button";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { formatDay, formatRupee, newRequestId } from "@/utils/billbook";
import ConfirmModal from "../components/ConfirmModal";
import ActivityLog from "./ActivityLog";
import DailyLedger from "./DailyLedger";
import FadePanel from "./FadePanel";
import { BTN_IN, BTN_OUT, BTN_SOFT, LEDGER_SECTIONS } from "./ledger.constants";
import LedgerDashboard from "./LedgerDashboard";
import LedgerEntryModal from "./LedgerEntryModal";
import PartyFormModal from "./PartyFormModal";
import PartyLedger from "./PartyLedger";

// Personal Daily Ledger (master admins only; the server checks it on every call).
// A row of tabs with the four sections (header style), the three action buttons, the active section below, and the dialogs. Every save bumps `version` to reload the open section.
export default function LedgerTab() {
  const [section, setSection] = useState("dashboard");
  const [opened, setOpened] = useState(() => new Set(["dashboard"])); // tabs opened once stay mounted (instant switch back)
  const [partyId, setPartyId] = useState(null);
  const [version, setVersion] = useState(0);
  const [partyForm, setPartyForm] = useState(null); // { party } while open
  const [entryForm, setEntryForm] = useState(null); // { entry?, type?, partyId? } while open
  const [voiding, setVoiding] = useState(null);
  const [voidRequest, setVoidRequest] = useState(null);
  const [runVoid, voidBusy] = useAction();
  const voidingNow = useRef(false); // a double click on "Void entry" sends one request
  const { data: parties } = useAsync(() => ledgerApi.parties(), [version], []);

  const reload = () => setVersion((v) => v + 1);
  const showSection = (id) => {
    setSection(id);
    setOpened((set) => (set.has(id) ? set : new Set(set).add(id)));
  };
  const openParty = (id) => {
    setPartyId(id);
    showSection("party");
  };
  const startVoid = (entry) => {
    setVoiding(entry);
    setVoidRequest(newRequestId());
  };
  const confirmVoid = async () => {
    if (voidingNow.current) return;
    voidingNow.current = true;
    try {
      if (await runVoid(() => ledgerApi.voidEntry(voiding.id, {}, voidRequest), { success: (r) => r.message, failure: "The entry could not be voided." })) {
        setVoiding(null);
        reload();
      }
    } finally {
      voidingNow.current = false;
    }
  };

  const common = { version, parties };
  return (
    <div className="space-y-5">
      <nav
        aria-label="Ledger sections"
        role="tablist"
        className="flex gap-1.5 overflow-x-auto rounded-xl border border-indigo-100 bg-linear-to-r from-slate-50 via-indigo-50/70 to-blue-50 p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {LEDGER_SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={section === s.id}
            aria-current={section === s.id ? "page" : undefined}
            onClick={() => showSection(s.id)}
            className={`flex min-w-max flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition ${section === s.id ? "bg-linear-to-r from-indigo-600 to-blue-600 text-white shadow-md" : "text-heading hover:bg-white/80 hover:shadow-sm"}`}
          >
            <i className={`bx ${s.icon} text-lg`} aria-hidden="true" /> {s.label}
          </button>
        ))}
      </nav>

      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap gap-2">
          <Button className={BTN_SOFT} icon="bx-user-plus" onClick={() => setPartyForm({ party: null })}>New Party</Button>
          <Button className={BTN_IN} icon="bx-plus" onClick={() => setEntryForm({ type: "PAYMENT_IN", partyId: section === "party" ? partyId : null })}>Payment Received</Button>
          <Button className={BTN_OUT} icon="bx-minus" onClick={() => setEntryForm({ type: "EXPENSE", partyId: section === "party" ? partyId : null })}>Expense</Button>
        </div>

        <div className="min-h-[28rem]">
          {opened.has("dashboard") && (
            <FadePanel active={section === "dashboard"}>
              <LedgerDashboard {...common} onOpenParty={openParty} />
            </FadePanel>
          )}
          {opened.has("party") && (
            <FadePanel active={section === "party"}>
              <PartyLedger
                {...common}
                partyId={partyId}
                onSelect={setPartyId}
                onEditParty={(party) => setPartyForm({ party })}
                onEditEntry={(entry) => setEntryForm({ entry })}
                onVoid={startVoid}
              />
            </FadePanel>
          )}
          {opened.has("daily") && (
            <FadePanel active={section === "daily"}>
              <DailyLedger {...common} onEditEntry={(entry) => setEntryForm({ entry })} onVoid={startVoid} />
            </FadePanel>
          )}
          {opened.has("activity") && (
            <FadePanel active={section === "activity"}>
              <ActivityLog {...common} />
            </FadePanel>
          )}
        </div>
      </div>

      {partyForm && (
        <PartyFormModal
          party={partyForm.party}
          onClose={() => setPartyForm(null)}
          onSaved={(party) => {
            setPartyForm(null);
            if (!partyForm.party && party) openParty(party.id);
            reload();
          }}
        />
      )}
      {entryForm && (
        <LedgerEntryModal
          entry={entryForm.entry}
          type={entryForm.type}
          partyId={entryForm.partyId}
          parties={parties}
          onClose={() => setEntryForm(null)}
          onSaved={() => {
            setEntryForm(null);
            reload();
          }}
        />
      )}
      <ConfirmModal
        open={Boolean(voiding)}
        title="Void entry"
        message={voiding ? `Void this entry of ${formatRupee(voiding.amount)} dated ${formatDay(voiding.entry_date)}? It stays in the ledger, struck out, and no longer counts in any total.` : ""}
        confirmLabel="Void entry"
        cancelLabel="Keep entry"
        busy={voidBusy}
        onClose={() => setVoiding(null)}
        onConfirm={confirmVoid}
      />
    </div>
  );
}
