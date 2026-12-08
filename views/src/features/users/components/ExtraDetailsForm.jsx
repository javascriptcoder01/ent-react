import { useEffect, useState } from "react";
import { userApi } from "@/api/services/user.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import Input from "@/components/common/Input";
import { useAction } from "@/hooks/useAction";
import { useForm } from "@/hooks/useForm";
import { getErrorMessage } from "@/utils/errorHandler";
import { parseJsonArray, toFormData, toFormValues } from "@/utils/formatters";
import { toast } from "@/utils/toast";

const date = { type: "date" };
const money = { type: "number", step: "0.01", placeholder: "0.00" };

// [title, icon, [[name, label, extraProps]]]
const SECTIONS = [
  ["ESIC Details", "bx-shield-quarter", [["esicNumber", "ESIC Number"], ["esicRegDate", "Registration Date", date]]],
  ["PF Details", "bx-building-house", [["pfNumber", "PF Account Number"], ["pfUAN", "UAN"], ["pfRegDate", "Registration Date", date]]],
  ["Salary Details", "bx-money", [["basicSalary", "Basic Salary", money], ["hra", "HRA", money], ["allowances", "Allowances", money], ["ctc", "CTC", money]]],
  ["Personal Information", "bx-user", [["aadhar", "Aadhaar Number"], ["pan", "PAN Number"], ["passport", "Passport Number"]]],
  ["Qualification", "bx-book", [["highest_qualification", "Highest Qualification", { placeholder: "e.g. MBA, B.Tech" }], ["institution", "Institution"], ["passing_year", "Year of Passing", { type: "number", placeholder: "YYYY" }]]],
  ["Bank Details", "bx-credit-card", [["bankAccount", "Account Number"], ["ifsc", "IFSC Code"], ["bankName", "Bank Name"]]],
];

const EMPTY = Object.fromEntries(SECTIONS.flatMap(([, , fields]) => fields.map(([name]) => [name, ""])));
let fileKey = 0;

export default function ExtraDetailsForm({ employeeId }) {
  const { setValues, values, bind } = useForm(EMPTY);
  const [existing, setExisting] = useState([]);
  const [uploads, setUploads] = useState([{ key: 0, file: null }]);
  const [loaded, setLoaded] = useState(false);
  const [run, saving] = useAction();

  const apply = (record) => {
    // the API returns camelCase for the two qualification fields it accepts in snake_case
    setValues(toFormValues(EMPTY, { ...record, highest_qualification: record.highestQualification, passing_year: record.passingYear }));
    setExisting(parseJsonArray(record.documents));
    setUploads((current) => (parseJsonArray(record.documents).length ? [] : current.slice(0, 1).map(() => ({ key: ++fileKey, file: null }))));
  };

  useEffect(() => {
    userApi
      .extra(employeeId)
      .then((record) => {
        apply(record);
        setLoaded(true);
      })
      .catch((error) => toast.error(getErrorMessage(error, "Could not load details")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId]);

  const submit = async (event) => {
    event.preventDefault();
    const formData = toFormData(values);
    formData.append("documentsManaged", "1");
    existing.forEach((name) => formData.append("existing_documents[]", name));
    uploads.forEach(({ file }) => file && formData.append("documents[]", file));
    await run(
      async () => {
        const result = await userApi.saveExtra(employeeId, formData);
        apply(result.extra);
        setUploads([]);
        return result;
      },
      { success: (r) => r.message, failure: "Error saving details" },
    );
  };

  const addUpload = () => setUploads((current) => [...current, { key: ++fileKey, file: null }]);

  return (
    <form onSubmit={submit} className="space-y-6">
      {SECTIONS.map(([title, icon, fields]) => (
        <Card key={title} title={<><i className={`bx ${icon} mr-2`} />{title}</>}>
          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-4">
            {fields.map(([name, label, extra]) => <Input key={name} label={label} {...bind(name)} {...extra} />)}
          </div>
        </Card>
      ))}
      <Card title={<><i className="bx bx-folder-open mr-2" />Attach Documents</>}>
        <div className="space-y-2">
          {existing.map((name) => (
            <div key={name} className="flex gap-2">
              <a href={`/MyUploads/${name}`} target="_blank" rel="noreferrer" className="input truncate text-primary">{name}</a>
              <Button variant="danger" icon="bx-trash" aria-label="Remove document" onClick={() => setExisting((c) => c.filter((n) => n !== name))} />
            </div>
          ))}
          {uploads.map((upload) => (
            <div key={upload.key} className="flex gap-2">
              <input type="file" aria-label="Document" className="input" accept=".pdf,.doc,.docx,image/*" onChange={(e) => setUploads((c) => c.map((u) => (u.key === upload.key ? { ...u, file: e.target.files[0] } : u)))} />
              <Button variant="danger" icon="bx-trash" aria-label="Remove document" onClick={() => setUploads((c) => c.filter((u) => u.key !== upload.key))} />
            </div>
          ))}
        </div>
        <Button variant="label" icon="bx-plus" className="mt-3" onClick={addUpload}>Add Document</Button>
      </Card>
      <div className="text-right">
        {/* disabled until loaded so an empty form can never overwrite saved details */}
        <Button type="submit" variant="success" icon="bx-save" loading={saving} disabled={!loaded}>Save Details</Button>
      </div>
    </form>
  );
}
