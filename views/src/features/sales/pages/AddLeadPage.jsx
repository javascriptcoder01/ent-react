import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { leadApi } from "@/api/services/sales.api";
import Card from "@/components/common/Card";
import FormActions from "@/components/common/FormActions";
import Input, { Select } from "@/components/common/Input";
import RepeatableRows from "@/components/common/RepeatableRows";
import StateCitySelect from "@/components/common/StateCitySelect";
import ExistingClientCheck from "@/features/marketing/components/ExistingClientCheck";
import { POC_FIELDS } from "@/features/marketing/marketing.constants";
import { useAction } from "@/hooks/useAction";
import { useForm } from "@/hooks/useForm";
import { CLIENT_CATEGORIES, CLIENT_PRIORITIES, CLIENT_SOURCES, CLIENT_STATUSES, CLIENT_TYPES } from "@/utils/constants";
import { parseJsonArray, toDateInput, toFormValues, toIsoDateTime } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { leadSchema } from "@/validations/commonSchemas";
import LeadFields from "../components/LeadFields";

const CLIENT = {
  clientType: "individual", registrationDate: "", clientName: "", phoneNumber: "", email: "", address1: "", state: "",
  city: "", postalCode: "", clientCategory: "event", clientSource: "", clientStatus: "active", priority: "medium",
};
const LEAD = {
  event_type: "travel", leadstate: "", leadcity: "", venue: "", event_date: "", requirement: "", people_count: "",
  lead_source: "call", lead_status: "new", leadpriority: "medium", next_followup: "", additional_details: "",
};
const LEAD_NAMES = { state: "leadstate", city: "leadcity", priority: "leadpriority" };

export default function AddLeadPage() {
  const navigate = useNavigate();
  const { values, setValues, errors, bind, check } = useForm({ ...CLIENT, ...LEAD, registrationDate: toDateInput() });
  const [clientId, setClientId] = useState(null);
  const [pocs, setPocs] = useState([{ name: "", designation: "", contact: "" }]);
  const [run, saving] = useAction();
  const existing = Boolean(clientId);

  const useClient = (client) => {
    setClientId(client.id);
    setValues((v) => ({ ...v, ...toFormValues(CLIENT, client), registrationDate: client.registrationDate?.slice(0, 10) ?? v.registrationDate }));
    setPocs(parseJsonArray(client.pocDetails));
  };

  const newClient = () => {
    setClientId(null);
    setValues((v) => ({ ...v, ...CLIENT, registrationDate: toDateInput() }));
    setPocs([{ name: "", designation: "", contact: "" }]);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!check(existing ? { ...leadSchema, phoneNumber: [], email: [] } : leadSchema)) return;
    const keyAccount = values.clientType === "key-account";
    if (!existing && keyAccount && pocs.some((p) => !p.name || !p.contact)) return toast.error("Each point of contact needs a name and contact number");
    const data = {
      ...values,
      id: clientId,
      clientCategory: values.clientCategory || null,
      next_followup: toIsoDateTime(values.next_followup),
      pocDetails: keyAccount ? pocs : [],
    };
    if (await run(() => leadApi.create(data), { success: (r) => r.message })) navigate("/marketing/clients");
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Card title="Client Details">
        <ExistingClientCheck onFound={useClient} />
        {existing && (
          <p className="mb-4 rounded-md bg-primary-soft p-3 text-primary">
            The lead will be added to existing client #{clientId}. Client details are not changed here.{" "}
            <button type="button" className="font-semibold underline" onClick={newClient}>Create a new client instead</button>
          </p>
        )}
        <fieldset disabled={existing} className="form-grid disabled:opacity-70">
          <Select label="Client Type" required options={CLIENT_TYPES} className="md:col-span-4" {...bind("clientType")} />
          <Input label="Registration Date" type="date" className="md:col-span-4" {...bind("registrationDate")} />
          <Input label="Client Name" required className="md:col-span-4" {...bind("clientName")} />
          {values.clientType === "key-account" && (
            <RepeatableRows label="Point of Contact" addLabel="Add Contact" rows={pocs} fields={POC_FIELDS} onChange={setPocs} />
          )}
          <Input label="Primary Phone" required type="tel" className="md:col-span-4" {...bind("phoneNumber")} />
          <Input label="Email" type="email" className="md:col-span-4" {...bind("email")} />
          <Input label="Address" className="md:col-span-4" {...bind("address1")} />
          <StateCitySelect state={values.state} city={values.city} onChange={(next) => setValues((v) => ({ ...v, ...next }))} />
          <Input label="Postal Code" className="md:col-span-3" {...bind("postalCode")} />
          <Select label="Client Category" placeholder="Select" options={CLIENT_CATEGORIES} className="md:col-span-3" {...bind("clientCategory")} />
          <Select label="Client Source" placeholder="Select Source" options={CLIENT_SOURCES} className="md:col-span-4" {...bind("clientSource")} />
          <Select label="Client Status" options={CLIENT_STATUSES} className="md:col-span-4" {...bind("clientStatus")} />
          <Select label="Client Priority" options={CLIENT_PRIORITIES} className="md:col-span-4" {...bind("priority")} />
        </fieldset>
      </Card>
      <Card title="Lead Details">
        <div className="form-grid">
          <LeadFields names={LEAD_NAMES} values={values} setValues={setValues} bind={bind} errors={errors} />
        </div>
        <FormActions saving={saving} submitLabel="Save Lead" backTo="/sales/leads" />
      </Card>
    </form>
  );
}
