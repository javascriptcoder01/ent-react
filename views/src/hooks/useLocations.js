import { useCallback, useEffect, useMemo } from "react";
import { lookupActions } from "@/features/lookups/lookupSlice";
import { useAppDispatch } from "./useAppDispatch";
import { useAppSelector } from "./useAppSelector";

export function useLocations() {
  const dispatch = useAppDispatch();
  const states = useAppSelector((s) => s.lookups.states);
  const cities = useAppSelector((s) => s.lookups.cities);

  useEffect(() => {
    dispatch(lookupActions.locationsRequested());
  }, [dispatch]);

  const stateMap = useMemo(() => Object.fromEntries(states.map((s) => [s.stateCode, s.stateName])), [states]);
  const cityMap = useMemo(() => Object.fromEntries(cities.map((c) => [String(c.id), c.cityName])), [cities]);
  const stateName = useCallback((code, fallback = "N/A") => stateMap[code] || code || fallback, [stateMap]);
  const citiesOf = useCallback((code) => cities.filter((c) => c.stateCode === code), [cities]);

  return { states, cities, cityMap, stateName, citiesOf };
}
