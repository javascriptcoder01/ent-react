import { useState } from "react";
import { Select } from "./Input";
import PromptModal from "./PromptModal";
import { lookupApi } from "@/api/services/lookup.api";
import { useAsync } from "@/hooks/useAsync";

const ADD_NEW = "__add_new__";

// Dropdown backed by /getDataFromField with an "Add New" entry
export default function LookupSelect({ model, label, value, onChange, onAdd, error, required, className }) {
  const { data, reload } = useAsync(() => lookupApi.field(model), [model], []);
  const [adding, setAdding] = useState(false);
  const names = data.map((item) => item.name);
  if (value && !names.includes(value)) names.unshift(value);

  return (
    <>
      <Select
        label={label}
        required={required}
        error={error}
        className={className}
        placeholder="Select"
        value={value ?? ""}
        onChange={(e) => (e.target.value === ADD_NEW ? setAdding(true) : onChange(e.target.value))}
        options={[...names.map((name) => ({ value: name, label: name })), { value: ADD_NEW, label: "+ Add New" }]}
      />
      <PromptModal
        open={adding}
        title={`Add ${label}`}
        label={label}
        onSubmit={onAdd}
        onClose={() => setAdding(false)}
        onSaved={(name) => {
          reload();
          onChange(name);
        }}
      />
    </>
  );
}
