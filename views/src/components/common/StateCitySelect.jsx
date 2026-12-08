import { Select } from "./Input";
import { useLocations } from "@/hooks/useLocations";

export default function StateCitySelect({
  state,
  city,
  onChange, // ({ state, city })
  labels = ["State", "City"],
  placeholders = ["Select State", "Select City"],
  errors = [],
  required = false,
  className = "md:col-span-3",
}) {
  const { states, citiesOf } = useLocations();
  const cityNames = [...new Set(citiesOf(state).map((c) => c.cityName))];
  // keep a stored city visible even if it is missing from City.json
  if (city && !cityNames.includes(city)) cityNames.unshift(city);

  return (
    <>
      <Select
        label={labels?.[0]}
        required={required}
        error={errors[0]}
        className={className}
        placeholder={placeholders[0]}
        value={state ?? ""}
        onChange={(e) => onChange({ state: e.target.value, city: "" })}
        options={states.map((s) => ({ value: s.stateCode, label: s.stateName }))}
      />
      <Select
        label={labels?.[1]}
        required={required}
        error={errors[1]}
        className={className}
        placeholder={placeholders[1]}
        value={city ?? ""}
        onChange={(e) => onChange({ state, city: e.target.value })}
        options={cityNames.map((name) => ({ value: name, label: name }))}
      />
    </>
  );
}
