import { useNavigate } from "react-router-dom";
import Button from "./Button";

export default function FormActions({ saving, submitLabel = "Save", backTo }) {
  const navigate = useNavigate();
  return (
    <div className="mt-6 flex gap-3">
      <Button type="submit" loading={saving}>{submitLabel}</Button>
      <Button variant="outline" onClick={() => navigate(backTo)}>Cancel</Button>
    </div>
  );
}
