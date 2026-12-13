import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import Button from "@/components/common/Button";
import Input, { Select, Textarea } from "@/components/common/Input";
import RepeatableRows from "@/components/common/RepeatableRows";
import StateCitySelect from "@/components/common/StateCitySelect";
import { useAction } from "@/hooks/useAction";
import { useForm } from "@/hooks/useForm";
import { CLIENT_CATEGORIES, CLIENT_PRIORITIES, CLIENT_SOURCES, CLIENT_STATUSES, CLIENT_TYPES, CONTACT_METHODS, CONTACT_TIMES } from "@/utils/constants";
import { getErrorMessage } from "@/utils/errorHandler";
import { parseJsonArray, toDateInput, toFormValues } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { clientSchema } from "@/validations/commonSchemas";
import ExistingClientCheck from "../components/ExistingClientCheck";
import { POC_FIELDS, SERVICE_FIELDS } from "../marketing.constants";

const GRID = "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3";

// Numbered section, same look as the Lead Entry Form steps
function Section({ number, title, icon, children }) {
  return (
    <section className="card" aria-label={title}>
      <div className="card-header justify-start">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">{number}</span>
        <h5 className="flex items-center gap-2 text-base">
          {title}
          {icon && <i className={`bx ${icon} text-lg text-primary`} aria-hidden="true" />}
        </h5>
      </div>
      <div className="card-body">
        <div className={`rounded-lg bg-body p-4 ${GRID}`}>{children}</div>
      </div>
    </section>
  );
}

const EMPTY = {
  clientType: "individual", registrationDate: "", clientName: "", phoneNumber: "", secondaryPhone: "", email: "",
  address1: "", address2: "", state: "", city: "", postalCode: "", country: "India", clientCategory: "event",
  clientSource: "", preferredContact: "phone", preferredTime: "", clientRequirements: "", clientStatus: "active",
  priority: "medium", clientSince: "", gstNumber: "", panNumber: "", internalNotes: "",
};

export default function ClientFormPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const id = params.get("id");
  const { values, setValues, errors, bind, check } = useForm({ ...EMPTY, registrationDate: toDateInput() });
  const [pocs, setPocs] = useState([{ name: "", designation: "", contact: "" }]);
  const [services, setServices] = useState([]);
  const [loaded, setLoaded] = useState(!id);
  const [run, saving] = useAction();

  const fill = useCallback(
    (client) => {
      const record = toFormValues(EMPTY, client);
      setValues({ ...record, country: record.country || "India", registrationDate: client.registrationDate?.slice(0, 10) ?? toDateInput() });
      setPocs(parseJsonArray(client.pocDetails));
      setServices(parseJsonArray(client.serviceDetails));
    },
    [setValues],
  );

  useEffect(() => {
    if (!id) return;
    clientApi
      .byId(id)
      .then((client) => {
        fill(client);
        setLoaded(true);
      })
      .catch((error) => toast.error(getErrorMessage(error, "Error loading client")));
  }, [id, fill]);

  const openExisting = (client) => {
    toast.success(`Existing client found: ${client.clientName} (#${client.id}). You are now editing that record.`);
    setParams({ id: client.id }, { replace: true });
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!check(clientSchema)) return;
    const keyAccount = values.clientType === "key-account";
    if (keyAccount && pocs.some((p) => !p.name || !p.contact)) return toast.error("Each point of contact needs a name and contact number");
    const data = {
      ...values,
      id,
      clientCategory: values.clientCategory || null,
      preferredContact: values.preferredContact || null,
      clientSince: values.clientSince || null,
      pocDetails: keyAccount ? pocs : [],
      serviceDetails: services.filter((s) => s.service || s.serviceDate),
    };
    if (await run(() => clientApi.save(data), { success: (r) => r.message })) navigate("/marketing/clients");
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-lg">{id ? "Edit Client" : "Client Registration"}</h4>
        {id && <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">Client #{id}</span>}
      </div>

      {/* picking an existing client switches the form to edit mode so no duplicate is created */}
      {!id && (
        <section className="rounded-lg bg-primary-soft p-5 [&>div]:mb-0">
          <ExistingClientCheck onFound={openExisting} />
          <p className="mt-2 text-xs">Type at least 5 characters. If the client already exists, its record opens here for editing.</p>
        </section>
      )}

      <Section number="1" title="Client Details" icon="bx-user">
        <Select label="Client Type" required options={CLIENT_TYPES} {...bind("clientType")} />
        <Input label="Registration Date" type="date" {...bind("registrationDate")} />
        <Input label="Client Name" required {...bind("clientName")} />
        {values.clientType === "key-account" && (
          <RepeatableRows label="Point of Contact" addLabel="Add Contact" rows={pocs} fields={POC_FIELDS} onChange={setPocs} className="col-span-full" />
        )}
        <Input label="Primary Phone" required type="tel" {...bind("phoneNumber")} />
        <Input label="Secondary Phone" type="tel" {...bind("secondaryPhone")} />
        <Input label="Email" type="email" {...bind("email")} />
      </Section>

      <Section number="2" title="Address" icon="bx-map">
        <Input label="Address Line 1" className="xl:col-span-2" {...bind("address1")} />
        <Input label="Address Line 2" {...bind("address2")} />
        <StateCitySelect state={values.state} city={values.city} errors={[errors.state]} className="" onChange={(next) => setValues((v) => ({ ...v, ...next }))} />
        <Input label="Postal Code" {...bind("postalCode")} />
        <Input label="Country" readOnly {...bind("country")} />
      </Section>

      <Section number="3" title="Requirements & Preferences" icon="bx-message-detail">
        <Select label="Client Category" placeholder="Select" options={CLIENT_CATEGORIES} {...bind("clientCategory")} />
        <Select label="Client Source" placeholder="Select Source" options={CLIENT_SOURCES} {...bind("clientSource")} />
        <Select label="Preferred Contact" placeholder="Select" options={CONTACT_METHODS} {...bind("preferredContact")} />
        <Select label="Preferred Time" placeholder="Any Time" options={CONTACT_TIMES} {...bind("preferredTime")} />
        <Textarea label="Client Requirements" className="col-span-full" {...bind("clientRequirements")} />
      </Section>

      <Section number="4" title="Status & Business Details" icon="bx-briefcase">
        <Select label="Client Status" options={CLIENT_STATUSES} {...bind("clientStatus")} />
        <Select label="Priority" options={CLIENT_PRIORITIES} {...bind("priority")} />
        <Input label="Client Since" type="date" {...bind("clientSince")} />
        <Input label="GST Number" maxLength={15} {...bind("gstNumber")} />
        <Input label="PAN Number" maxLength={10} {...bind("panNumber")} />
        <RepeatableRows label="Previous Services" addLabel="Add Service" rows={services} fields={SERVICE_FIELDS} onChange={setServices} className="col-span-full" />
        <Textarea label="Internal Notes" className="col-span-full" {...bind("internalNotes")} />
      </Section>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="submit" loading={saving || !loaded}>Save</Button>
        <Button variant="outline" onClick={() => navigate("/marketing/clients")}>Cancel</Button>
      </div>
    </form>
  );
}
