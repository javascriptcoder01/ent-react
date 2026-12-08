// useLeaveCount.js — form ki dates ke liye kitne din katenge (holidays saal-wise laakar)
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { countLeaveDaysClient } from "@/utils/attendanceTime";
import { fetchHolidays } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";

const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value);

// F1 resource mein ek time par ek hi saal rehta hai, isliye ek-ek karke laao aur jodte jao
function useHolidayMap(years) {
  const dispatch = useAppDispatch();
  const { data, params, loading, error } = useAppSelector(selectResource("holidays"));
  const [byYear, setByYear] = useState({});
  const requested = useRef(new Set());

  useEffect(() => {
    if (!loading && !error && data && params?.year) setByYear((current) => ({ ...current, [params.year]: data }));
  }, [data, params, loading, error]);

  const key = years.join(",");
  useEffect(() => {
    if (loading) return;
    const next = key.split(",").map(Number).find((year) => year && !byYear[year] && !requested.current.has(year));
    if (!next) return;
    requested.current.add(next);
    dispatch(fetchHolidays({ year: next }));
  }, [dispatch, key, loading, byYear]);

  const holidays = useMemo(
    () =>
      new Map(
        Object.values(byYear)
          .flat()
          .filter((holiday) => holiday.isActive !== false)
          .map((holiday) => [holiday.holidayDate, holiday.name]),
      ),
    [byYear],
  );
  return { holidays, ready: years.every((year) => byYear[year]), error };
}

export function useLeaveCount({ fromDate, toDate, dayType }) {
  const workingDays = useAppSelector((state) => state.attendance.resources.settings.data?.workingDays);
  const valid = isDate(fromDate) && isDate(toDate) && toDate >= fromDate;
  const years = valid ? [...new Set([Number(fromDate.slice(0, 4)), Number(toDate.slice(0, 4))])] : [];
  const { holidays, ready, error } = useHolidayMap(years);

  const count = countLeaveDaysClient({ fromDate, toDate, dayType, workingDays, holidayDates: holidays });
  return { ...count, valid, ready: valid && ready && Boolean(workingDays), error };
}
