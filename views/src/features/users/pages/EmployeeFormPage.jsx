import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { lookupApi } from "@/api/services/lookup.api";
import { userApi } from "@/api/services/user.api";
import Card from "@/components/common/Card";
import FormActions from "@/components/common/FormActions";
import ImageInput from "@/components/common/ImageInput";
import Input, { Select } from "@/components/common/Input";
import LookupSelect from "@/components/common/LookupSelect";
import { useAction } from "@/hooks/useAction";
import { useForm } from "@/hooks/useForm";
import { getErrorMessage } from "@/utils/errorHandler";
import { toFormData, toFormValues } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { employeeSchema } from "@/validations/commonSchemas";
import { GENDERS, SHIFTS } from "../user.constants";

const EMPTY = {
  name: "", username: "", password: "", dob: "", gender: "", phoneNumber: "", email: "", address: "", dept: "",
  desg: "", doj: "", qualification: "", exp: "", shiftTimming: "", emerCont: "", emerContMobile: "",
};

const digits = (value) => value.replace(/\D/g, "").slice(0, 10);

export default function EmployeeFormPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get("id");
  const { values, setValues, setValue, errors, bind, check } = useForm(EMPTY);
  const [image, setImage] = useState(null);
  const [existingImage, setExistingImage] = useState(null);
  const [run, saving] = useAction();

  useEffect(() => {
    if (!id) return;
    userApi
      .byId(id)
      .then((employee) => {
        // never put the stored password hash into the form; blank = keep current
        setValues({ ...toFormValues(EMPTY, employee), password: "" });
        setExistingImage(employee.empImage);
      })
      .catch((error) => toast.error(getErrorMessage(error, "Failed to fetch employee details")));
  }, [id, setValues]);

  const phone = (name) => ({ ...bind(name), type: "tel", inputMode: "numeric", onChange: (e) => setValue(name, digits(e.target.value)) });

  const submit = async (event) => {
    event.preventDefault();
    if (!check(employeeSchema(Boolean(id)))) return;
    const formData = toFormData(values);
    if (image) formData.append("empImage", image);
    const save = () => (id ? userApi.update(id, formData) : userApi.create(formData));
    if (await run(save, { success: (r) => r.message })) navigate("/hr/employees");
  };

  return (
    <Card title={id ? "Edit Employee" : "Add Employee"}>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <Input label="Full Name" required className="md:col-span-6" {...bind("name")} />
          <Input label="UserName" required className="md:col-span-3" autoComplete="off" {...bind("username")} />
          <Input label="Password" required={!id} type="password" className="md:col-span-3" autoComplete="new-password" placeholder={id ? "Leave blank to keep current" : ""} {...bind("password")} />
          <Input label="Date of Birth" type="date" className="md:col-span-3" {...bind("dob")} />
          <Select label="Gender" required placeholder="Select" options={GENDERS} className="md:col-span-3" {...bind("gender")} />
          <Input label="Phone Number" required className="md:col-span-3" {...phone("phoneNumber")} />
          <Input label="Email" type="email" className="md:col-span-3" {...bind("email")} />
          <Input label="Address" className="md:col-span-6" {...bind("address")} />
          <LookupSelect model="Department" label="Department" className="md:col-span-3" value={values.dept} error={errors.dept} onChange={(v) => setValue("dept", v)} onAdd={lookupApi.addDepartment} />
          <Input label="Designation/Title" className="md:col-span-3" {...bind("desg")} />
          <Input label="Date of Joining" type="date" className="md:col-span-3" {...bind("doj")} />
          <Input label="Qualifications" className="md:col-span-3" {...bind("qualification")} />
          <Input label="Experience" className="md:col-span-3" {...bind("exp")} />
          <Select label="Shift Timing" placeholder="Select" options={SHIFTS} className="md:col-span-3" {...bind("shiftTimming")} />
          <Input label="Emergency Contact (Name)" className="md:col-span-3" {...bind("emerCont")} />
          <Input label="Emergency Contact (Mobile)" className="md:col-span-3" {...phone("emerContMobile")} />
          <ImageInput label="Employee Image" className="md:col-span-3" existing={existingImage} onChange={setImage} />
        </div>
        <FormActions saving={saving} backTo="/hr/employees" />
      </form>
    </Card>
  );
}
