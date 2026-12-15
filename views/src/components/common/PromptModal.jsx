import { useState } from "react";
import { createPortal } from "react-dom";
import Modal from "./Modal";
import Button from "./Button";
import Input from "./Input";
import { useAction } from "@/hooks/useAction";
import { toast } from "@/utils/toast";

// Single text field dialog (add department, add vendor type, ...)
export default function PromptModal({ open, title, label, onSubmit, onSaved, onClose }) {
  const [value, setValue] = useState("");
  const [run, busy] = useAction();

  const close = () => {
    setValue("");
    onClose();
  };

  const submit = async (event) => {
    event.preventDefault();
    // React events bubble through the component tree even from a portal,
    // so stop this one from reaching a surrounding form (for example Add Employee).
    event.stopPropagation();
    console.log("PromptModal submit fired:", value); // temporary, remove after testing
    const text = value.trim();
    if (!text) return toast.error(`Please enter a ${label}`);
    if (await run(() => onSubmit(text), { success: `${label} added` })) {
      onSaved(text);
      close();
    }
  };

  // Rendered into document.body so the dialog's <form> is never nested inside another <form>
  return createPortal(
    <Modal open={open} title={title} onClose={close}>
      <form onSubmit={submit} className="space-y-4">
        <Input label={label} value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={close}>Close</Button>
          <Button type="submit" loading={busy}>Save</Button>
        </div>
      </form>
    </Modal>,
    document.body
  );
}