// useSettingsForm.js — settings wale tabs ka common form: sirf apne fields, badlaav ho tabhi Save
import { useEffect, useState } from "react";
import { useAppSelector } from "@/hooks/useAppSelector";
import { validateSettingsForm } from "@/validations/attendance.validation";
import { updateSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import { useSaveOp } from "./useSaveOp";

const selectSettings = selectResource("settings");

// server ke working days se sirf wahi keys jo wapas bhejni hain
const cleanDays = (days) =>
  days.map(({ dayOfWeek, isWorking, weekRule }) => ({ dayOfWeek, isWorking: Boolean(isWorking), weekRule: weekRule || null }));

// fields: setting keys, "workingDays" bhi ho sakta hai
export function useSettingsForm(fields) {
  const { data } = useAppSelector(selectSettings);
  const all = { ...data.settings, workingDays: cleanDays(data.workingDays) };
  const saved = Object.fromEntries(fields.map((field) => [field, all[field]]));
  const savedKey = JSON.stringify(saved);

  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const [save, saving] = useSaveOp(updateSettings);

  // server se nayi value aate hi draft hata do
  useEffect(() => setDraft(null), [savedKey]);

  const values = draft ?? saved;
  const dirty = draft !== null && JSON.stringify(draft) !== savedKey;

  const setValue = (name, value) => {
    setDraft((current) => ({ ...(current ?? saved), [name]: value }));
    setErrors({});
  };

  const reset = () => {
    setDraft(null);
    setErrors({});
  };

  const submit = () => {
    const found = validateSettingsForm({ ...all, ...values });
    setErrors(found);
    if (!Object.keys(found).length) save(values);
  };

  // doosre tab ke field ka error (jaise office time chhota karne par half day cutoff)
  const otherError = Object.entries(errors).find(([field]) => !fields.includes(field))?.[1];

  return { all, values, setValue, errors, otherError, dirty, saving, submit, reset };
}
