// useServerNow.js — server ke time par chalne wali ghadi (phone ki galat ghadi se farak nahi)
import { useEffect, useState } from "react";

// serverTime: response ka ISO time, loadedAt: jab wo response aaya (phone ki ghadi)
export function useServerNow(serverTime, loadedAt, interval = 1000) {
  const [, setTick] = useState(0); // sirf re-render ke liye

  useEffect(() => {
    const timer = setInterval(() => setTick((tick) => tick + 1), interval);
    return () => clearInterval(timer);
  }, [interval]);

  const offset = serverTime && loadedAt ? Date.parse(serverTime) - loadedAt : 0;
  // har render par taaza time: phone sone ke baad wapas aaye to purana time na dikhe
  return new Date(Date.now() + offset);
}
