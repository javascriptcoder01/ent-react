import { useRef, useState } from "react";
import { fileApi } from "@/api/services/master.api";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Input, { Textarea } from "@/components/common/Input";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { formatDate } from "@/utils/formatters";
import { toast } from "@/utils/toast";

export default function UploadFilesPage() {
  const { data: files, loading, error, reload } = useAsync(fileApi.list, [], []);
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState("");
  const fileInput = useRef(null);
  const [run, busy] = useAction();

  const upload = async (event) => {
    event.preventDefault();
    const file = fileInput.current.files[0];
    if (!file) return toast.error("Choose a file first");
    const formData = new FormData();
    formData.append("file", file);
    formData.append("notes", notes);
    if (await run(() => fileApi.upload(formData), { success: (r) => r.message, failure: "Error uploading file" })) {
      event.target.reset();
      setNotes("");
      reload();
    }
  };

  const act = async (action, failure) => {
    if (await run(action, { success: (r) => r.message, failure })) reload();
  };

  const rows = files.filter((f) => `${f.id} ${f.filename} ${f.notes} ${f.status}`.toLowerCase().includes(search.toLowerCase()));

  const columns = [
    { key: "id", header: "File ID" },
    { key: "filename", header: "File Name" },
    { key: "createdAt", header: "Upload Date", render: (f) => formatDate(f.createdAt) },
    { key: "notes", header: "Notes", render: (f) => f.notes || "No notes" },
    { key: "status", header: "Status", render: (f) => f.status || "Pending" },
    {
      key: "actions",
      header: "Actions",
      render: (f) => (
        <div className="flex gap-1">
          <a className="btn btn-icon" href={fileApi.downloadUrl(f.id)} title="Download" aria-label="Download"><i className="bx bx-download" /></a>
          <Button variant="icon" icon="bx-refresh" title="Toggle Status" aria-label="Toggle Status" disabled={busy} onClick={() => act(() => fileApi.toggleStatus(f.id), "Error updating status")} />
          <Button variant="icon" icon="bx-trash" title="Delete" aria-label="Delete" disabled={busy} onClick={() => window.confirm("Are you sure you want to delete this file?") && act(() => fileApi.remove(f.id), "Could not delete file")} />
        </div>
      ),
    },
  ];

  return (
    <>
      <Card title="Upload New File">
        <form onSubmit={upload} className="space-y-4">
          <label className="block">
            <span className="label">Choose File</span>
            <input ref={fileInput} type="file" name="file" className="input" />
          </label>
          <Textarea label="Notes" placeholder="Enter notes about the file..." value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Button type="submit" icon="bx-upload" loading={busy}>Upload File</Button>
        </form>
      </Card>
      <Card title="Uploaded Files" bodyClassName="" actions={<Input type="search" placeholder="Search files" value={search} onChange={(e) => setSearch(e.target.value)} />}>
        <DataTable columns={columns} rows={rows} loading={loading} error={error} pageSize={10} emptyText="No files uploaded" />
      </Card>
    </>
  );
}
