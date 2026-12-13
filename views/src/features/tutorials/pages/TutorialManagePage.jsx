import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { tutorialApi } from "@/api/services/tutorial.api";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Input, { Select, Textarea } from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { formatDate } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { formatFileSize, MANUAL_NAME_SUGGESTIONS, MAX_PDF_MB, pdfFileError, searchByName, TUTORIAL_STATUSES } from "../tutorialUtils";

const EMPTY_FORM = { title: "", description: "", sortOrder: "0", status: "Active" };

// Admin: add / edit / delete user manuals (one PDF each). Server checks permission management.tutorials (or admin).
export default function TutorialManagePage() {
  const { data, loading, error, reload } = useAsync(() => tutorialApi.list({ all: true }), [], { tutorials: [], canManage: false });
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null); // the manual being edited, or null when adding
  const [fileError, setFileError] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useViewMode("tutorialsManage.view");
  const fileInput = useRef(null);
  const formRef = useRef(null);
  const [run, busy] = useAction();

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditing(null);
    setFileError("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const startEdit = (t) => {
    setEditing(t);
    setForm({ title: t.title, description: t.description ?? "", sortOrder: String(t.sortOrder ?? 0), status: t.status });
    setFileError("");
    if (fileInput.current) fileInput.current.value = "";
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const submit = async (event) => {
    event.preventDefault();
    const file = fileInput.current?.files[0];
    if (!form.title.trim()) return toast.error("Please enter the manual name.");
    if (!editing && !file) return toast.error("Please choose a PDF file to upload.");
    const problem = pdfFileError(file);
    if (problem) return setFileError(problem);

    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => formData.append(key, value));
    if (file) formData.append("file", file);
    const saved = await run(() => (editing ? tutorialApi.update(editing.id, formData) : tutorialApi.create(formData)), {
      success: (r) => r.message,
      failure: "The user manual could not be saved.",
    });
    if (saved) {
      resetForm();
      reload();
    }
  };

  const remove = async (t) => {
    if (!window.confirm(`Delete the user manual "${t.title}"? Its PDF file will be removed as well.`)) return;
    if (await run(() => tutorialApi.remove(t.id), { success: (r) => r.message, failure: "The user manual could not be deleted." })) {
      if (editing?.id === t.id) resetForm();
      reload();
    }
  };

  const manuals = searchByName(data.tutorials, search);
  const emptyText = search.trim() ? "No user manuals match this name." : "No user manuals uploaded yet";

  // Preview / Download / Edit / Delete — same buttons in the table and on the cards
  const actionButtons = (t) => (
    <>
      <Link className="btn btn-icon" to={`/tutorials/${t.id}`} title="Preview" aria-label={`Preview ${t.title}`}>
        <i className="bx bx-show" aria-hidden="true" />
      </Link>
      <a className="btn btn-icon" href={tutorialApi.downloadUrl(t.id)} title="Download PDF" aria-label={`Download ${t.title}`}>
        <i className="bx bx-download" aria-hidden="true" />
      </a>
      <Button variant="icon" icon="bx-edit" title="Edit" aria-label={`Edit ${t.title}`} disabled={busy} onClick={() => startEdit(t)} />
      <Button variant="icon" icon="bx-trash" title="Delete" aria-label={`Delete ${t.title}`} disabled={busy} onClick={() => remove(t)} />
    </>
  );

  const cards = (
    <div className="p-5">
      {error ? (
        <ErrorMessage message={error} />
      ) : loading ? (
        <Loader />
      ) : !manuals.length ? (
        <EmptyState icon="bx-book-open" message={emptyText} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {manuals.map((t) => (
            <article key={t.id} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition hover:border-primary/40">
              <div className="flex flex-1 items-start gap-3 px-4 py-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-danger/10 text-3xl text-danger" aria-hidden="true">
                  <i className="bx bxs-file-pdf" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h6 className="break-words text-base">{t.title}</h6>
                    <span className="flex shrink-0 flex-wrap justify-end gap-1">
                      {!t.fileAvailable && <Badge tone="danger">PDF missing</Badge>}
                      <Badge tone={t.status === "Active" ? "success" : "neutral"}>{t.status}</Badge>
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm">{t.description || "No description"}</p>
                  <p className="mt-2 text-xs">
                    Order {t.sortOrder} · PDF {formatFileSize(t.fileSize)} · Updated {formatDate(t.updatedAt)}
                    {t.updatedBy ? ` by ${t.updatedBy}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-1 border-t border-border bg-body/50 px-3 py-2">{actionButtons(t)}</div>
            </article>
          ))}
        </div>
      )}
    </div>
  );

  const columns = [
    { key: "sortOrder", header: "Order" },
    {
      key: "title",
      header: "Manual Name",
      render: (t) => (
        <div className="min-w-0">
          <p className="font-medium text-heading">{t.title}</p>
          {t.description && <p className="line-clamp-1 text-xs">{t.description}</p>}
        </div>
      ),
    },
    {
      key: "file",
      header: "PDF File",
      render: (t) =>
        t.fileAvailable ? (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <i className="bx bxs-file-pdf text-lg text-danger" aria-hidden="true" />
            {formatFileSize(t.fileSize)}
          </span>
        ) : (
          <span title="Edit this manual and upload its PDF again">
            <Badge tone="danger">
              <i className="bx bx-error" aria-hidden="true" /> PDF missing
            </Badge>
          </span>
        ),
    },
    { key: "status", header: "Status", render: (t) => <Badge tone={t.status === "Active" ? "success" : "neutral"}>{t.status}</Badge> },
    {
      key: "updatedAt",
      header: "Last Updated",
      render: (t) => (
        <span className="whitespace-nowrap">
          {formatDate(t.updatedAt)}
          {t.updatedBy && <span className="block text-xs">by {t.updatedBy}</span>}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (t) => <div className="flex gap-1">{actionButtons(t)}</div>,
    },
  ];

  return (
    <>
      <div ref={formRef}>
        <Card
          title={editing ? `Edit User Manual: ${editing.title}` : "Add User Manual"}
          actions={
            <Link to="/tutorials" className="btn btn-outline">
              <i className="bx bx-book-open" aria-hidden="true" /> View as employee
            </Link>
          }
        >
          <form onSubmit={submit} className="form-grid" noValidate>
            <Input
              className="md:col-span-6"
              label="Manual Name"
              required
              maxLength={150}
              list="manual-name-suggestions"
              placeholder="e.g. Lead Management"
              value={form.title}
              onChange={set("title")}
            />
            <datalist id="manual-name-suggestions">
              {MANUAL_NAME_SUGGESTIONS.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <Input className="md:col-span-2" label="Display Order" type="number" min={0} max={9999} value={form.sortOrder} onChange={set("sortOrder")} />
            <Select className="md:col-span-4" label="Status" options={TUTORIAL_STATUSES} value={form.status} onChange={set("status")} />
            <Textarea className="md:col-span-12" label="Description" maxLength={500} placeholder="What employees will learn from this manual (optional)" value={form.description} onChange={set("description")} />
            <label className="block md:col-span-12">
              <span className="label">
                PDF File {!editing && <span className="text-danger">*</span>}
              </span>
              <input ref={fileInput} type="file" name="file" accept="application/pdf,.pdf" className="input" onChange={(e) => setFileError(pdfFileError(e.target.files[0]))} />
              <span className={`mt-1 block text-xs ${fileError ? "text-danger" : ""}`}>
                {fileError ||
                  (editing
                    ? editing.fileAvailable
                      ? `Leave empty to keep the current PDF (${formatFileSize(editing.fileSize)}).`
                      : "The PDF of this manual is missing. Please upload it again."
                    : `PDF only, up to ${MAX_PDF_MB} MB.`)}
              </span>
            </label>
            <div className="flex flex-wrap justify-end gap-2 md:col-span-12">
              {editing && (
                <Button variant="outline" onClick={resetForm} disabled={busy}>
                  Cancel
                </Button>
              )}
              <Button type="submit" icon={editing ? "bx-save" : "bx-upload"} loading={busy}>
                {editing ? "Save Changes" : "Upload Manual"}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <Card
        title="User Manuals"
        bodyClassName=""
        actions={
          <>
            <Input type="search" placeholder="Search by manual name" aria-label="Search by manual name" value={search} onChange={(e) => setSearch(e.target.value)} />
            <ViewToggle view={view} onChange={setView} label="User manuals view" />
          </>
        }
      >
        {view === "grid" ? cards : <DataTable columns={columns} rows={manuals} loading={loading} error={error} pageSize={10} emptyText={emptyText} />}
      </Card>
    </>
  );
}
