import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { companyApi } from "@/api/services/master.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import FormActions from "@/components/common/FormActions";
import Input, { Select } from "@/components/common/Input";
import StateCitySelect from "@/components/common/StateCitySelect";
import { useAction } from "@/hooks/useAction";
import { useForm } from "@/hooks/useForm";
import { toDateInput, toFormValues } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { getErrorMessage } from "@/utils/errorHandler";
import { companySchema } from "@/validations/commonSchemas";

const EMPTY = { companyName: "", regNumber: "", mobile: "", email: "", gstNumber: "", address: "", state: "", city: "", zipCode: "", status: "Active", regDate: "" };

export default function CompanyFormPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get("id");
  const initial = { ...EMPTY, regDate: toDateInput() };
  const { values, setValues, errors, bind, check, reset } = useForm(initial);
  const [run, saving] = useAction();

  useEffect(() => {
    if (!id) return;
    companyApi
      .byId(id)
      .then((company) => setValues(toFormValues(EMPTY, company)))
      .catch((error) => toast.error(getErrorMessage(error, "Error loading company details")));
  }, [id, setValues]);

  const submit = async (event) => {
    event.preventDefault();
    if (!check(companySchema)) return;
    if (await run(() => companyApi.save({ ...values, id }), { success: (r) => r.message, failure: "Error saving company data" })) navigate("/companies");
  };

  return (
    <Card title="Basic Company Details">
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <Input label="Company Name" required className="md:col-span-12" {...bind("companyName")} />
          <Input label="Registration Number" required className="md:col-span-6" {...bind("regNumber")} />
          <Input label="Mobile Number" required type="tel" inputMode="numeric" className="md:col-span-6" {...bind("mobile")} onChange={(e) => setValues((v) => ({ ...v, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) }))} />
          <Input label="Email" required type="email" className="md:col-span-6" {...bind("email")} />
          <Input label="GST Number" required className="md:col-span-6" {...bind("gstNumber")} />
          <Input label="Registered Address" required className="md:col-span-6" {...bind("address")} />
          <StateCitySelect state={values.state} city={values.city} errors={[errors.state]} onChange={(next) => setValues((v) => ({ ...v, ...next }))} />
          <Input label="ZIP Code" required className="md:col-span-4" {...bind("zipCode")} />
          <Select label="Status" required className="md:col-span-4" options={[{ value: "Active", label: "Active" }, { value: "Inactive", label: "Inactive" }]} {...bind("status")} />
          <Input label="Registration Date" required type="date" className="md:col-span-4" {...bind("regDate")} />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <FormActions saving={saving} submitLabel="Submit" backTo="/companies" />
          <Button variant="outline" onClick={() => reset(initial)} className={id ? "hidden" : ""}>Reset</Button>
        </div>
      </form>
    </Card>
  );
}
