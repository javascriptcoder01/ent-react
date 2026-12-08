import { useEffect, useRef, useState } from "react";
import { clientApi } from "@/api/services/marketing.api";
import Input from "@/components/common/Input";
import { useDebounce } from "@/hooks/useDebounce";

// Looks a client up by name / phone / email and hands a match to the form
export default function ExistingClientCheck({ onFound }) {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const term = useDebounce(query.trim(), 500);
  const callback = useRef(onFound);
  callback.current = onFound;

  useEffect(() => {
    setMessage("");
    if (term.length < 5) return undefined;
    let active = true;
    clientApi
      .check(term)
      .then(({ exists, data }) => {
        if (!active) return;
        setMessage(exists ? `Existing client found: ${data.clientName} (#${data.id}). Details filled in.` : "No existing client found.");
        if (exists) callback.current(data);
      })
      .catch(() => active && setMessage("Could not check for an existing client."));
    return () => {
      active = false;
    };
  }, [term]);

  return (
    <div className="mb-5 max-w-xl">
      <Input label="Check Existing Client" type="search" placeholder="Enter name, phone number or email" value={query} onChange={(e) => setQuery(e.target.value)} />
      {message && <p className="mt-1 text-xs text-primary">{message}</p>}
    </div>
  );
}
