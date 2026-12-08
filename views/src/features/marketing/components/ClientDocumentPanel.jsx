import { useRef } from "react";
import { clientApi } from "@/api/services/marketing.api";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import Input, { Select } from "@/components/common/Input";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { useForm } from "@/hooks/useForm";
import { DOCUMENT_TYPES } from "@/utils/constants";
import { formatDate, toFormData } from "@/utils/formatters";
import { toast } from "@/utils/toast";

const EMPTY = { document_type: "Contract", description: "" };

export default function ClientDocumentPanel({ clientId }) {
  const { data, loading, error, reload } = useAsync(() => clientApi.documents(clientId), [clientId], []);
  const { values, bind, reset } = useForm(EMPTY);
  const fileInput = useRef(null);
  const [run, saving] = useAction();

  const submit = async (event) => {
    event.preventDefault();
    const file = fileInput.current.files[0];
    if (!file) return toast.error("Choose a document first");
    const formData = toFormData({ ...values, client_id: clientId });
    formData.append("document", file);
    const form = event.target;
    if (await run(() => clientApi.uploadDocument(formData), { success: (r) => r.message })) {
      form.reset();
      reset();
      reload();
    }
  };

  const columns = [
    { key: "createdAt", header: "Date", render: (d) => formatDate(d.createdAt) },
    { key: "document_type", header: "Type" },
    { key: "description", header: "Description", render: (d) => d.description || "-" },
    { key: "view", header: "Document", render: (d) => <a className="text-primary" href={`/MyUploads/${d.file_path}`} target="_blank" rel="noreferrer">View</a> },
  ];

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="grid items-end gap-3 md:grid-cols-[12rem_1fr_1fr_auto]">
        <Select label="Document Type" options={DOCUMENT_TYPES} {...bind("document_type")} />
        <Input label="Description" {...bind("description")} />
        <label>
          <span className="label">Document</span>
          <input ref={fileInput} type="file" className="input" />
        </label>
        <Button type="submit" icon="bx-upload" loading={saving}>Upload</Button>
      </form>
      <DataTable columns={columns} rows={data} loading={loading} error={error} emptyText="No documents uploaded" />
    </div>
  );
}
