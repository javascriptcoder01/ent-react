import { useCallback, useEffect, useState } from "react";
import { adminDashboardDemo } from "../demo/adminDashboard.demo";
import { revenueDashboardDemo } from "../demo/revenueDashboard.demo";
import { userDashboardDemo } from "../demo/userDashboard.demo";

// The ONLY switch between demo data and the real API. When the APIs exist, set this to "api"
// and fill API_LOADERS below — the dashboards themselves do not change.
export const DATA_SOURCE = "demo";

const DEMO_DELAY_MS = 400;
const DEMO_LOADERS = { admin: adminDashboardDemo, user: userDashboardDemo, revenue: revenueDashboardDemo };
// e.g. admin: (filters) => dashboardApi.admin(filters)  — each must resolve to the shape documented in demo/*.demo.js
const API_LOADERS = {};

// Demo-only preview of the other widget states: add ?demo=empty or ?demo=error to the URL.
// "error" fails the first load only, so the Retry button can be tried.
function demoPreview() {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("demo");
}

function emptyLike(value) {
  if (Array.isArray(value)) return [];
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, emptyLike(v)]));
  return typeof value === "number" ? 0 : value;
}

function load(kind, filters, attempt) {
  if (DATA_SOURCE !== "demo") {
    const loader = API_LOADERS[kind];
    return loader ? loader(filters) : Promise.reject(new Error(`No API loader for "${kind}" dashboard`));
  }
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        const preview = demoPreview();
        if (preview === "error" && attempt === 0) throw new Error("Dashboard data load nahi ho paya (demo error).");
        const data = DEMO_LOADERS[kind](filters);
        resolve(preview === "empty" ? emptyLike(data) : data);
      } catch (error) {
        reject(error);
      }
    }, DEMO_DELAY_MS);
  });
}

/**
 * useDashboardData("admin" | "user" | "revenue", filters) -> { data, loading, error, refresh, updatedAt }
 * Re-loads when the filters change (compared by value) and when refresh() is called.
 * While re-loading, the previous data stays in `data` and `loading` is true.
 */
export function useDashboardData(kind, filters = {}) {
  const key = JSON.stringify(filters);
  const [state, setState] = useState({ data: null, loading: true, error: null, updatedAt: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    load(kind, JSON.parse(key), attempt)
      .then((data) => active && setState({ data, loading: false, error: null, updatedAt: new Date() }))
      .catch((error) => active && setState({ data: null, loading: false, error: error?.message || "Data load nahi ho paya.", updatedAt: null }));
    return () => {
      active = false;
    };
  }, [kind, key, attempt]);

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);

  return { ...state, refresh };
}
