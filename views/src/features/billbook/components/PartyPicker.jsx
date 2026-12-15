import { useEffect, useRef, useState } from "react";
import { billbookApi } from "@/api/services/billbook.api";
import Input, { Select } from "@/components/common/Input";
import { PARTY_TYPES } from "../billbook.constants";

const SEARCHABLE = ["CLIENT", "VENDOR", "EMPLOYEE"];

/**
 * Party of an entry. value / onChange: { party_type, party_id, party_name }.
 * Client / Vendor / Employee: search (300 ms after typing stops, at least 2 characters) and pick one; Other: free text.
 */
export default function PartyPicker({ value, onChange, error }) {
  const [query, setQuery] = useState(value.party_name ?? "");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const boxRef = useRef(null);
  const searchable = SEARCHABLE.includes(value.party_type);

  // Search as the user types (only for Client / Vendor / Employee, and not right after a pick)
  useEffect(() => {
    if (!searchable || !open) return undefined;
    const text = query.trim();
    if (text.length < 2) {
      setResults([]);
      return undefined;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { parties } = await billbookApi.parties({ type: value.party_type, q: text });
        if (active) setResults(parties ?? []);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open, searchable, value.party_type]);

  // Close the dropdown on a click outside
  useEffect(() => {
    const onDown = (e) => !boxRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const changeType = (party_type) => {
    setQuery("");
    setResults([]);
    onChange({ party_type, party_id: "", party_name: "" });
  };
  const type = (text) => {
    setQuery(text);
    setOpen(true);
    // Typing again unlinks the picked party; the typed text is kept as the name
    onChange({ ...value, party_id: "", party_name: text });
  };
  const pick = (party) => {
    setQuery(party.name);
    setOpen(false);
    onChange({ ...value, party_id: String(party.id), party_name: party.name });
  };

  return (
    <div className="grid gap-4 md:grid-cols-12">
      <Select className="md:col-span-4" label="Party type" options={PARTY_TYPES} value={value.party_type} onChange={(e) => changeType(e.target.value)} />
      {searchable ? (
        <div ref={boxRef} className="relative md:col-span-8">
          <Input
            label="Party"
            required
            placeholder={`Search ${PARTY_TYPES.find((p) => p.value === value.party_type)?.label.toLowerCase()} by name`}
            value={query}
            onChange={(e) => type(e.target.value)}
            onFocus={() => setOpen(true)}
            error={error}
            autoComplete="off"
          />
          {value.party_id && (
            <p className="mt-1 text-xs text-success">
              <i className="bx bx-link" aria-hidden="true" /> Linked to the selected {value.party_type.toLowerCase()}
            </p>
          )}
          {open && query.trim().length >= 2 && !value.party_id && (
            <ul role="listbox" className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-border bg-surface shadow-card">
              {searching && <li className="px-3 py-2 text-xs">Searching…</li>}
              {!searching && !results.length && <li className="px-3 py-2 text-xs">No match found. The typed name will be saved as it is.</li>}
              {results.map((p) => (
                <li key={p.id}>
                  <button type="button" role="option" aria-selected="false" className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-body" onClick={() => pick(p)}>
                    <span className="truncate text-heading">{p.name || "(no name)"}</span>
                    {p.phone && <span className="shrink-0 text-xs">{p.phone}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <Input className="md:col-span-8" label="Party name" required maxLength={150} placeholder="Who was paid / who paid" value={value.party_name} onChange={(e) => onChange({ ...value, party_id: "", party_name: e.target.value })} error={error} />
      )}
    </div>
  );
}
