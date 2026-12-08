import { useCallback, useRef, useState } from "react";
import { campaignApi } from "@/api/services/marketing.api";
import { getErrorMessage } from "@/utils/errorHandler";

// Loads each Mailchimp report once, one at a time (Mailchimp limits parallel requests)
export function useCampaignReports() {
  const [reports, setReports] = useState({});
  const cache = useRef(new Map());
  const queue = useRef(Promise.resolve());

  const load = useCallback((id) => {
    if (!cache.current.has(id)) {
      const request = queue.current.then(() =>
        campaignApi
          .report(id)
          .then((data) => ({ data }))
          .catch((error) => ({ error: error?.response?.data?.details || getErrorMessage(error) }))
          .then((result) => {
            setReports((all) => ({ ...all, [id]: result }));
            return result;
          }),
      );
      cache.current.set(id, request);
      queue.current = request;
    }
    return cache.current.get(id);
  }, []);

  // Forget a failed report so the next load() asks again
  const retry = useCallback(
    (id) => {
      if (reports[id]?.error) {
        cache.current.delete(id);
        setReports((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)));
      }
      return load(id);
    },
    [reports, load],
  );

  return { reports, load, retry };
}
