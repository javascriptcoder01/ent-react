import { useState } from "react";
import { validate } from "@/validations/commonSchemas";
import { toast } from "@/utils/toast";

export function useForm(initialValues) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});

  const setValue = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => (current[name] ? { ...current, [name]: "" } : current));
  };

  // Spread onto a field: {...bind("name")}
  const bind = (name) => ({
    name,
    value: values[name] ?? "",
    error: errors[name],
    onChange: (event) => setValue(name, event.target.value),
  });

  const check = (schema) => {
    const found = validate(values, schema);
    setErrors(found);
    const first = Object.values(found)[0];
    if (first) toast.error(first);
    return !first;
  };

  const reset = (next = initialValues) => {
    setValues(next);
    setErrors({});
  };

  return { values, setValues, setValue, errors, bind, check, reset };
}
