import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "@/utils/errorHandler";

// Loads data when `deps` change and ignores out-of-date responses
export function useAsync(loader, deps = [], initialData = null) {
  const [state, setState] = useState({ data: initialData, loading: true, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve()
      .then(loader)
      .then((data) => active && setState({ data: data ?? initialData, loading: false, error: null }))
      .catch((error) => active && setState({ data: initialData, loading: false, error: getErrorMessage(error) }));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { ...state, reload };
}
