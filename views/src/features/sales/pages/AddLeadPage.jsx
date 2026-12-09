// Lead Entry Form: existing client search → step 1 (lead entry) → step 2 (lead status + address)
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import { leadApi } from "@/api/services/sales.api";
import Button from "@/components/common/Button";
import Input, { Select, Textarea } from "@/components/common/Input";
import RepeatableRows from "@/components/common/RepeatableRows";
import StateCitySelect from "@/components/common/StateCitySelect";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { POC_FIELDS } from "@/features/marketing/marketing.constants";
import { useDebounce } from "@/hooks/useDebounce";
import { useLocations } from "@/hooks/useLocations";
import { CLIENT_CATEGORIES, CLIENT_PRIORITIES, CLIENT_SOURCES, CLIENT_STATUSES, CLIENT_TYPES, EVENT_TYPES, LEAD_PRIORITIES, LEAD_STATUSES } from "@/utils/constants";
import { getErrorMessage } from "@/utils/errorHandler";
import { parseJsonArray, toDateInput, toFormValues, toIsoDateTime } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { validateLeadEntry, validateLeadStatus } from "@/validations/commonSchemas";

// existing client par yeh fields bharkar lock ho jaate hain
const CLIENT = {
  clientType: "individual", registrationDate: "", clientName: "", phoneNumber: "", email: "",
  clientSource: "", clientCategory: "event", clientStatus: "active", priority: "medium",
};
const LEAD = {
  location: "", people_count: "", event_date: "", next_followup: "",
  event_type: "travel", lead_status: "new", leadpriority: "medium", remarks: "",
};
const ADDRESS = { venue: "", address: "", state: "", city: "", postalCode: "", country: "India" };
const SUGGESTED = ["Moradabad", "Bareilly", "Rampur", "Meerut", "Lucknow", "Delhi", "Noida", "Ghaziabad", "Agra", "Dehradun"];

const freshValues = () => ({ ...CLIENT, ...LEAD, registrationDate: toDateInput() });
const blankPocs = () => [{ name: "", designation: "", contact: "" }];
const GRID = "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3";

// 5+ characters, 500 ms ruk kar; purane query ka jawab ignore
function ClientSearch({ client, onResult, onNewClient }) {
  const [query, setQuery] = useState("");
  const [notFound, setNotFound] = useState("");
  const term = useDebounce(query.trim(), 500);
  const typed = useRef("");
  const callback = useRef(onResult);
  callback.current = onResult;

  useEffect(() => {
    setNotFound("");
    if (term.length < 5) return undefined;
    let active = true;
    const current = () => active && typed.current.trim() === term;
    clientApi
      .check(term)
      .then(({ exists, data }) => {
        if (!current()) return;
        callback.current(exists ? data : null);
        if (!exists) setNotFound("No existing client found. Fill the details to create a new client.");
      })
      .catch(() => current() && setNotFound("Could not check for an existing client."));
    return () => {
      active = false;
    };
  }, [term]);

  const change = (value) => {
    typed.current = value;
    setQuery(value);
  };

  return (
    <section className="rounded-lg bg-primary-soft p-5">
      <h5 className="mb-3 text-base">Existing Client Check</h5>
      <Input
        type="search"
        className="max-w-xl"
        placeholder="Enter name, phone number or email (5+ characters)"
        value={query}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
      />
      {client && (
        <div className="mt-3 flex flex-wrap items-center gap-3" role="status">
          <p className="font-medium text-primary">Existing client found: #{client.id} {client.clientName}</p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              change("");
              onNewClient();
            }}
          >
            Use a new client
          </Button>
        </div>
      )}
      <ErrorMessage tone="warning" message={notFound} className="mt-3" />
    </section>
  );
}

function Step({ number, title, children, ...props }) {
  return (
    <section className="card" aria-label={title} {...props}>
      <div className="card-header justify-start">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">{number}</span>
        <h5 className="text-base">{title}</h5>
      </div>
      <div className="card-body">{children}</div>
    </section>
  );
}

export default function AddLeadPage() {
  const navigate = useNavigate();
  const { cities } = useLocations();
  const [values, setValues] = useState(freshValues);
  const [pocs, setPocs] = useState(blankPocs);
  const [client, setClient] = useState(null); // existing client
  const [address, setAddress] = useState(null);
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState("");
  const [saving, setSaving] = useState(false);
  const [resetKey, setResetKey] = useState(0); // Clear par search box bhi khali
  const existing = Boolean(client);

  const bind = (name) => ({
    value: values[name],
    error: errors[name],
    onChange: (event) => {
      const value = event.target.value;
      setValues((v) => ({ ...v, [name]: value }));
      setErrors((current) => ({ ...current, [name]: undefined }));
    },
  });
  const bindAddress = (name) => ({ value: address[name], onChange: (e) => setAddress((a) => ({ ...a, [name]: e.target.value })) });

  const onSearchResult = (found) => {
    if (found) {
      setClient(found);
      setValues((v) => ({
        ...v,
        ...toFormValues(CLIENT, found),
        registrationDate: found.registrationDate?.slice(0, 10) ?? "",
        location: v.location || found.city || "",
      }));
      setPocs(parseJsonArray(found.pocDetails));
      setErrors({});
    } else if (client) {
      // naya search match nahi hua: lead purane client par na chali jaye
      setClient(null);
      setValues((v) => ({ ...v, ...CLIENT, registrationDate: toDateInput() }));
      setPocs(blankPocs());
    }
  };

  const resetForm = () => {
    setValues(freshValues());
    setPocs(blankPocs());
    setClient(null);
    setAddress(null);
    setStep(1);
    setErrors({});
    setBanner("");
  };

  const show = (found) => {
    setErrors(found);
    const messages = Object.values(found).filter(Boolean);
    setBanner(messages.length ? `Please fix: ${messages.join(" ")}` : "");
    return !messages.length;
  };

  const continueToStatus = () => {
    if (show(validateLeadEntry(values, pocs, existing))) setStep(2);
  };

  // step 1 mein Enter kabhi save nahi karta
  const onStepOneEnter = (event) => {
    if (event.key !== "Enter" || event.target.tagName === "BUTTON") return;
    event.preventDefault();
    continueToStatus();
  };

  // typed city jaani-pehchani ho (aur ek hi state mein) to uska state code
  const locationState = () => {
    const name = values.location.trim().toLowerCase();
    const codes = [...new Set(cities.filter((c) => c.cityName.toLowerCase() === name).map((c) => c.stateCode))];
    return codes.length === 1 ? codes[0] : "";
  };

  const submit = async (event) => {
    event.preventDefault();
    if (step !== 2) return continueToStatus();
    if (!show({ ...validateLeadEntry(values, pocs, existing), ...validateLeadStatus(values) })) return;
    setSaving(true);
    try {
      const response = await leadApi.create({
        ...values,
        id: client?.id ?? null,
        location: values.location.trim(),
        locationState: locationState(),
        next_followup: toIsoDateTime(values.next_followup),
        pocDetails: values.clientType === "key-account" ? pocs : [],
        address,
      });
      toast.success(response.message);
      navigate("/marketing/clients");
    } catch (error) {
      setBanner(getErrorMessage(error, "Could not save the lead"));
      setSaving(false);
    }
  };

  const suggestions = [...new Set([...SUGGESTED, ...cities.map((c) => c.cityName)])];
  const locked = { disabled: existing };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <h4 className="text-lg">Lead Entry Form</h4>
      <ClientSearch key={resetKey} client={client} onResult={onSearchResult} onNewClient={resetForm} />
      <ErrorMessage message={banner} />

      <Step number="1" title="Lead Entry" onKeyDown={onStepOneEnter}>
        <div className={`rounded-lg bg-body p-4 ${GRID}`}>
          <Select label="Client Type" required options={CLIENT_TYPES} {...locked} {...bind("clientType")} />
          <Input label="Registration Date" required type="date" {...locked} {...bind("registrationDate")} />
          <Input label="Client/Company Name" required maxLength={255} {...locked} {...bind("clientName")} />
          {values.clientType === "key-account" && (
            <fieldset disabled={existing} className="col-span-full">
              <RepeatableRows label="Point of Contact *" addLabel="Add Contact" rows={pocs} fields={POC_FIELDS} onChange={setPocs} className="" />
              {errors.pocDetails && <p className="mt-1 text-xs text-danger">{errors.pocDetails}</p>}
            </fieldset>
          )}
          <Input
            label="Phone"
            required
            type="tel"
            inputMode="numeric"
            {...locked}
            {...bind("phoneNumber")}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
              setValues((v) => ({ ...v, phoneNumber: digits }));
              setErrors((current) => ({ ...current, phoneNumber: undefined }));
            }}
          />
          <div>
            <Input label="Location" required list="lead-locations" autoComplete="off" maxLength={255} {...bind("location")} />
            <datalist id="lead-locations">
              {suggestions.map((name) => <option key={name} value={name} />)}
            </datalist>
          </div>
          <Input label="Email" type="email" {...locked} {...bind("email")} />
          <Input label="No. of People" type="number" min="0" step="1" {...bind("people_count")} />
          <Input label="Date of Event" required type="date" {...bind("event_date")} />
          <Input label="Follow Up" required type="datetime-local" {...bind("next_followup")} />
          <Select label="Source" placeholder="Select Source" options={CLIENT_SOURCES} {...locked} {...bind("clientSource")} />
          <Select label="Type" placeholder="Select" options={CLIENT_CATEGORIES} {...locked} {...bind("clientCategory")} />
          <Select label="Status" options={CLIENT_STATUSES} {...locked} {...bind("clientStatus")} />
          <Select label="Priority" options={CLIENT_PRIORITIES} {...locked} {...bind("priority")} />
        </div>
        {step === 1 && (
          <div className="mt-4 flex justify-end">
            <Button icon="bx-right-arrow-alt" onClick={continueToStatus}>Continue to Lead Status</Button>
          </div>
        )}
      </Step>

      {step === 2 && (
        <Step number="2" title="Lead Status">
          <div className={GRID}>
            <Select label="Event Type" required options={EVENT_TYPES} {...bind("event_type")} />
            <Select label="Lead Status" required options={LEAD_STATUSES} {...bind("lead_status")} />
            <Select label="Priority" required options={LEAD_PRIORITIES} {...bind("leadpriority")} />
            <Input label="Next Follow Up" required type="datetime-local" {...bind("next_followup")} />
            <Textarea label="Remarks" className="col-span-full" maxLength={10000} {...bind("remarks")} />
          </div>

          {address ? (
            <div className="mt-4 rounded-lg border border-border p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h6>Address</h6>
                <Button size="sm" variant="outline" icon="bx-x" onClick={() => setAddress(null)}>Remove</Button>
              </div>
              <div className={GRID}>
                <Input label="Venue" maxLength={255} {...bindAddress("venue")} />
                <Input label="Address" className="md:col-span-2" maxLength={500} {...bindAddress("address")} />
                <StateCitySelect state={address.state} city={address.city} className="" onChange={(next) => setAddress((a) => ({ ...a, ...next }))} />
                <Input label="Postal Code" maxLength={10} {...bindAddress("postalCode")} />
                <Input label="Country" maxLength={60} {...bindAddress("country")} />
              </div>
            </div>
          ) : (
            <Button variant="label" size="sm" icon="bx-plus" className="mt-4" onClick={() => setAddress({ ...ADDRESS })}>Add Address</Button>
          )}
        </Step>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        {step === 2 && <Button type="submit" loading={saving}>Save Lead</Button>}
        <Button
          variant="outline"
          disabled={saving}
          onClick={() => {
            resetForm();
            setResetKey((key) => key + 1);
          }}
        >
          Clear
        </Button>
        <Button variant="outline" disabled={saving} onClick={() => navigate("/sales/leads")}>Cancel</Button>
      </div>
    </form>
  );
}
