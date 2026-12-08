import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import Card from "@/components/common/Card";
import FormActions from "@/components/common/FormActions";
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
    <Card title={id ? "Edit Client" : "Client Registration"}>
      {/* picking an existing client switches the form to edit mode so no duplicate is created */}
      {!id && <ExistingClientCheck onFound={openExisting} />}
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <Select label="Client Type" required options={CLIENT_TYPES} className="md:col-span-4" {...bind("clientType")} />
          <Input label="Registration Date" type="date" className="md:col-span-4" {...bind("registrationDate")} />
          <Input label="Client Name" required className="md:col-span-4" {...bind("clientName")} />
          {values.clientType === "key-account" && (
            <RepeatableRows label="Point of Contact" addLabel="Add Contact" rows={pocs} fields={POC_FIELDS} onChange={setPocs} />
          )}
          <Input label="Primary Phone" required type="tel" className="md:col-span-4" {...bind("phoneNumber")} />
          <Input label="Secondary Phone" type="tel" className="md:col-span-4" {...bind("secondaryPhone")} />
          <Input label="Email" type="email" className="md:col-span-4" {...bind("email")} />
          <Input label="Address Line 1" className="md:col-span-6" {...bind("address1")} />
          <Input label="Address Line 2" className="md:col-span-6" {...bind("address2")} />
          <StateCitySelect state={values.state} city={values.city} errors={[errors.state]} onChange={(next) => setValues((v) => ({ ...v, ...next }))} />
          <Input label="Postal Code" className="md:col-span-3" {...bind("postalCode")} />
          <Input label="Country" readOnly className="md:col-span-3" {...bind("country")} />
          <Select label="Client Category" placeholder="Select" options={CLIENT_CATEGORIES} className="md:col-span-3" {...bind("clientCategory")} />
          <Select label="Client Source" placeholder="Select Source" options={CLIENT_SOURCES} className="md:col-span-3" {...bind("clientSource")} />
          <Select label="Preferred Contact" placeholder="Select" options={CONTACT_METHODS} className="md:col-span-3" {...bind("preferredContact")} />
          <Select label="Preferred Time" placeholder="Any Time" options={CONTACT_TIMES} className="md:col-span-3" {...bind("preferredTime")} />
          <Textarea label="Client Requirements" className="md:col-span-12" {...bind("clientRequirements")} />
          <Select label="Client Status" options={CLIENT_STATUSES} className="md:col-span-4" {...bind("clientStatus")} />
          <Select label="Priority" options={CLIENT_PRIORITIES} className="md:col-span-4" {...bind("priority")} />
          <Input label="Client Since" type="date" className="md:col-span-4" {...bind("clientSince")} />
          <RepeatableRows label="Previous Services" addLabel="Add Service" rows={services} fields={SERVICE_FIELDS} onChange={setServices} />
          <Input label="GST Number" maxLength={15} className="md:col-span-6" {...bind("gstNumber")} />
          <Input label="PAN Number" maxLength={10} className="md:col-span-6" {...bind("panNumber")} />
          <Textarea label="Internal Notes" className="md:col-span-12" {...bind("internalNotes")} />
        </div>
        <FormActions saving={saving || !loaded} backTo="/marketing/clients" />
      </form>
    </Card>
  );
}
