import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { lookupApi } from "@/api/services/lookup.api";
import { vendorApi } from "@/api/services/management.api";
import Card from "@/components/common/Card";
import FormActions from "@/components/common/FormActions";
import Input, { Select, Textarea } from "@/components/common/Input";
import LookupSelect from "@/components/common/LookupSelect";
import RepeatableRows from "@/components/common/RepeatableRows";
import StateCitySelect from "@/components/common/StateCitySelect";
import { useAction } from "@/hooks/useAction";
import { useForm } from "@/hooks/useForm";
import { getErrorMessage } from "@/utils/errorHandler";
import { parseJsonArray, toFormValues } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { vendorSchema } from "@/validations/commonSchemas";

const EMPTY = {
  vendorName: "", contactPerson: "", phoneNumber: "", email: "", state: "", city: "", vendorType: "", vendorRating: "",
  vendorPortfolio: "", vendorStatus: "Active", vendorNotes: "", accNumber: "", accType: "", gstNumber: "",
};
const CONTACT_FIELDS = [
  { key: "poc", placeholder: "POC", required: true },
  { key: "pocName", placeholder: "POC Name", required: true },
  { key: "contactDetails", placeholder: "Contact Details", required: true },
];
const SERVICE_FIELDS = [
  { key: "serviceName", placeholder: "Service Name", required: true },
  { key: "avgRent", placeholder: "Avg Rent (Per Unit)", type: "number" },
  { key: "serviceDetails", placeholder: "Service Details" },
];
const toOptions = (list) => list.map((v) => ({ value: v, label: v }));

export default function VendorFormPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get("id");
  const { values, setValues, setValue, errors, bind, check } = useForm(EMPTY);
  const [nationalService, setNationalService] = useState(false);
  const [contacts, setContacts] = useState([{ poc: "", pocName: "", contactDetails: "" }]);
  const [services, setServices] = useState([{ serviceName: "", avgRent: "", serviceDetails: "" }]);
  const [loaded, setLoaded] = useState(!id);
  const [run, saving] = useAction();

  useEffect(() => {
    if (!id) return;
    vendorApi
      .byId(id)
      .then((vendor) => {
        setValues(toFormValues(EMPTY, vendor));
        setNationalService(Boolean(Number(vendor.nationalService)));
        setContacts(parseJsonArray(vendor.contacts));
        setServices(parseJsonArray(vendor.services));
        setLoaded(true);
      })
      .catch((error) => toast.error(getErrorMessage(error, "Error loading vendor")));
  }, [id, setValues]);

  const submit = async (event) => {
    event.preventDefault();
    if (!check(vendorSchema)) return;
    if (contacts.some((c) => !c.poc || !c.pocName || !c.contactDetails) || services.some((s) => !s.serviceName)) {
      return toast.error("Please complete every contact and service row, or remove it.");
    }
    const data = { ...values, id, vendorRating: values.vendorRating || null, nationalService: nationalService ? 1 : 0, contacts, services };
    if (await run(() => vendorApi.save(data), { success: (r) => r.message })) navigate("/management/vendors");
  };

  return (
    <Card title="Vendor Registration">
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <Input label="Vendor Name" required className="md:col-span-6" {...bind("vendorName")} />
          <Input label="Contact Person" required className="md:col-span-6" {...bind("contactPerson")} />
          <Input label="Phone Number" required type="tel" inputMode="numeric" className="md:col-span-6" {...bind("phoneNumber")} onChange={(e) => setValue("phoneNumber", e.target.value.replace(/\D/g, "").slice(0, 10))} />
          <Input label="Email" type="email" className="md:col-span-6" {...bind("email")} />
          <StateCitySelect required state={values.state} city={values.city} errors={[errors.state, errors.city]} onChange={(next) => setValues((v) => ({ ...v, ...next }))} />
          <LookupSelect model="VendorType" label="Vendor Type" required className="md:col-span-6" value={values.vendorType} error={errors.vendorType} onChange={(v) => setValue("vendorType", v)} onAdd={lookupApi.addVendorType} />
          <RepeatableRows label="Contact Details" addLabel="Add Contact" rows={contacts} fields={CONTACT_FIELDS} onChange={setContacts} />
          <RepeatableRows label="Services" addLabel="Add Service" rows={services} fields={SERVICE_FIELDS} onChange={setServices} />
          <Input label="Rating" type="number" min="1" max="5" placeholder="1-5" className="md:col-span-3" {...bind("vendorRating")} />
          <Input label="Portfolio (Website/Insta/Facebook)" placeholder="Enter Portfolio Link" className="md:col-span-5" {...bind("vendorPortfolio")} />
          <Select label="Vendor Status" required options={toOptions(["Active", "Inactive", "Blacklisted"])} className="md:col-span-4" {...bind("vendorStatus")} />
          <Textarea label="Internal Review Notes" placeholder="Write any important notes" className="md:col-span-12" {...bind("vendorNotes")} />
          <label className="flex items-center gap-2 md:col-span-12">
            <input type="checkbox" checked={nationalService} onChange={(e) => setNationalService(e.target.checked)} />
            Available for National/International Service
          </label>
          <Input label="Account Number" inputMode="numeric" className="md:col-span-4" {...bind("accNumber")} />
          <Select label="Account Type" placeholder="Select" options={toOptions(["GST", "NON-GST"])} className="md:col-span-4" {...bind("accType")} />
          <Input label="GST Number" className="md:col-span-4" {...bind("gstNumber")} />
        </div>
        <FormActions saving={saving || !loaded} backTo="/management/vendors" />
      </form>
    </Card>
  );
}
