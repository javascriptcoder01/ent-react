import { useCallback, useState } from "react";
import { getErrorMessage } from "@/utils/errorHandler";
import { toast } from "@/utils/toast";

// Runs a mutation, reports the outcome as a toast and tracks the busy state
export function useAction() {
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (action, { success, failure } = {}) => {
    setBusy(true);
    try {
      const result = await action();
      const message = typeof success === "function" ? success(result) : success;
      if (message) toast.success(message);
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, failure));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return [run, busy];
}
