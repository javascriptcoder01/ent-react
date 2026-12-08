// Office location add / edit panel
import { useState } from "react";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import Input from "@/components/common/Input";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useGeolocation } from "@/hooks/useGeolocation";
import { validateOfficeForm } from "@/validations/attendance.validation";
import { toNumber, YesNo } from "./fields";
import OfficeMap from "./OfficeMap";

const round = (value) => Number(value.toFixed(7));
const hasPoint = ({ latitude, longitude }) =>
  latitude !== "" && longitude !== "" && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;

export default function OfficeForm({ office, saving, onSave, onClose }) {
  const [values, setValues] = useState(office);
  const [errors, setErrors] = useState({});
  const [mapFailed, setMapFailed] = useState(false);
  const location = useGeolocation();

  const set = (changes) => {
    setValues((current) => ({ ...current, ...changes }));
    setErrors({});
  };
  const setPoint = (latitude, longitude) => set({ latitude: round(latitude), longitude: round(longitude) });

  const locateMe = async () => {
    const coords = await location.request();
    if (coords) setPoint(coords.latitude, coords.longitude);
  };

  const submit = (event) => {
    event.preventDefault();
    const found = validateOfficeForm(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    onSave({ ...values, name: values.name.trim() });
  };

  const coordinate = (name, label) => ({
    label,
    type: "number",
    step: "any",
    readOnly: !mapFailed,
    value: values[name],
    error: errors[name],
    onChange: (event) => set({ [name]: toNumber(event.target.value) }),
  });

  return (
    <Card title={values.id ? "Edit Office Location" : "Add Office Location"}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Office name" required maxLength={150} value={values.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} />
          <YesNo label="Active" value={values.isActive} onChange={(isActive) => set({ isActive })} />
        </div>

        <OfficeMap
          point={hasPoint(values) ? { lat: values.latitude, lng: values.longitude } : null}
          radius={values.radiusMeters}
          onPick={({ lat, lng }) => setPoint(lat, lng)}
          onError={setMapFailed}
        />

        <div>
          <Button variant="label" icon="bx-current-location" loading={location.loading} onClick={locateMe}>
            Use my current location
          </Button>
          {location.accuracy !== null && <span className="ml-3 text-xs">Accuracy ±{Math.round(location.accuracy)} m</span>}
          <ErrorMessage message={location.error} className="mt-2" />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Input {...coordinate("latitude", "Latitude")} />
          <Input {...coordinate("longitude", "Longitude")} />
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <label className="flex-1">
            <span className="label">Radius: {values.radiusMeters || 0} m</span>
            <input
              type="range"
              min="20"
              max="1000"
              step="10"
              className="w-full accent-primary"
              value={Math.min(1000, Number(values.radiusMeters) || 20)}
              onChange={(e) => set({ radiusMeters: Number(e.target.value) })}
            />
          </label>
          <Input
            type="number"
            min="20"
            max="5000"
            label="Radius (m)"
            className="md:w-40"
            value={values.radiusMeters}
            error={errors.radiusMeters}
            onChange={(e) => set({ radiusMeters: toNumber(e.target.value) })}
          />
        </div>

        <div className="flex gap-3">
          <Button type="submit" loading={saving}>Save</Button>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}
