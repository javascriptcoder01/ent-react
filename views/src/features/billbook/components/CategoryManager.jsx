import { useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Input, { Select } from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { ENTRY_TYPES } from "../billbook.constants";
import { selectBillbookCategories, selectBillbookSaving } from "../billbookSelectors";
import { billbookActions as a } from "../billbookSlice";
import { useCloseOnSave } from "../useCloseOnSave";
import ConfirmModal from "./ConfirmModal";

const HEX = /^#[0-9a-fA-F]{6}$/;

function CategoryForm({ category, onClose }) {
  const dispatch = useAppDispatch();
  const saving = useAppSelector(selectBillbookSaving);
  const markSubmitted = useCloseOnSave(onClose);
  const [form, setForm] = useState({ name: category?.name ?? "", type: category?.type ?? "DEBIT", color: category?.color ?? "#6366F1" });
  const [errors, setErrors] = useState({});
  const typeLocked = Boolean(category?.usedCount);

  const submit = (event) => {
    event.preventDefault();
    const found = {};
    const name = form.name.trim();
    if (!name || name.length > 100) found.name = "Name must be 1 to 100 characters long.";
    if (form.color && !HEX.test(form.color)) found.color = "Color must be a hex value such as #4F46E5.";
    setErrors(found);
    if (Object.keys(found).length) return;
    markSubmitted();
    dispatch(a.saveCategory({ id: category?.id, body: { name, type: form.type, color: form.color } }));
  };

  return (
    <Modal open title={category ? `Edit category: ${category.name}` : "Add category"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Name" required maxLength={100} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={errors.name} autoFocus />
        <Select label="Type" options={ENTRY_TYPES} value={form.type} disabled={typeLocked} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} />
        {typeLocked && <p className="-mt-2 text-xs">The type cannot be changed because entries use this category.</p>}
        <div className="flex items-end gap-3">
          <Input className="flex-1" label="Colour" value={form.color} maxLength={7} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))} error={errors.color} />
          <input type="color" aria-label="Pick a colour" className="h-[38px] w-14 cursor-pointer rounded border border-border bg-surface p-1" value={HEX.test(form.color) ? form.color : "#6366F1"} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value.toUpperCase() }))} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" icon="bx-save" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

// Admin: categories grouped by Debit / Credit — add, edit, mark inactive / active, delete when unused
export default function CategoryManager() {
  const dispatch = useAppDispatch();
  const categories = useAppSelector(selectBillbookCategories);
  const saving = useAppSelector(selectBillbookSaving);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, row = edit
  const [deleting, setDeleting] = useState(null);
  const closeDelete = useCloseOnSave(() => setDeleting(null));

  const setStatus = (c, status) => dispatch(a.saveCategory({ id: c.id, body: { status } }));

  return (
    <section className="card min-w-0" aria-label="Categories">
      <div className="card-header">
        <h5 className="text-base">Categories</h5>
        <Button size="sm" icon="bx-plus" onClick={() => setEditing({})}>Add category</Button>
      </div>
      {ENTRY_TYPES.map((t) => (
        <div key={t.value}>
          <p className="bg-body/60 px-5 py-2 text-xs font-semibold tracking-wide uppercase">{t.label}</p>
          <ul className="divide-y divide-border">
            {categories.filter((c) => c.type === t.value).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: c.color || "#94a3b8" }} aria-hidden="true" />
                <span className={`min-w-0 flex-1 ${c.status === "Inactive" ? "text-text line-through" : "text-heading"}`}>{c.name}</span>
                <span className="text-xs">{c.usedCount} used</span>
                <Badge tone={c.status === "Active" ? "success" : "neutral"}>{c.status}</Badge>
                <span className="flex gap-1">
                  <Button variant="icon" icon="bx-edit" title="Edit" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)} />
                  {c.usedCount === 0 ? (
                    <Button variant="icon" icon="bx-trash" title="Delete" aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)} />
                  ) : c.status === "Active" ? (
                    <Button variant="icon" icon="bx-hide" title="Mark inactive" aria-label={`Mark ${c.name} inactive`} disabled={saving} onClick={() => setStatus(c, "Inactive")} />
                  ) : (
                    <Button variant="icon" icon="bx-show" title="Mark active" aria-label={`Mark ${c.name} active`} disabled={saving} onClick={() => setStatus(c, "Active")} />
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {editing && <CategoryForm category={editing.id ? editing : null} onClose={() => setEditing(null)} />}
      <ConfirmModal
        open={Boolean(deleting)}
        title="Delete category"
        message={`Delete the category "${deleting?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Keep category"
        busy={saving}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          closeDelete();
          dispatch(a.removeCategory(deleting.id));
        }}
      />
    </section>
  );
}

