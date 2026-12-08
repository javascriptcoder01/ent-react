import { useEffect, useState } from "react";
import { Field } from "./Input";
import { toast } from "@/utils/toast";

const TYPES = ["image/jpeg", "image/png"];
const MAX_BYTES = 400 * 1024;

export default function ImageInput({ label, existing, onChange, className }) {
  const [preview, setPreview] = useState(null);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const pick = (event) => {
    const file = event.target.files[0];
    if (file && (!TYPES.includes(file.type) || file.size > MAX_BYTES)) {
      toast.error("Only JPG, JPEG, PNG under 400KB are allowed.");
      event.target.value = "";
      setPreview(null);
      return onChange(null);
    }
    setPreview(file ? URL.createObjectURL(file) : null);
    onChange(file ?? null);
  };

  const source = preview || (existing && `/MyUploads/${existing}`);

  return (
    <Field label={label} className={className}>
      <input type="file" aria-label={label} className="input" accept={TYPES.join(",")} onChange={pick} />
      {source && <img src={source} alt={`${label} preview`} className="mt-2 size-24 rounded object-cover shadow-card" />}
    </Field>
  );
}
