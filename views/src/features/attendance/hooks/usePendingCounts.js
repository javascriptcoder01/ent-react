// Approval tabs par pending ki ginti (har 2 minute; approve / reject ke baad saga khud taaza karti hai)
import { useEffect } from "react";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { fetchPendingLeaves, fetchPendingRegularizations } from "../attendanceActions";

const REFRESH_MS = 120000;

export function usePendingCounts({ leaves, regularizations }) {
  const dispatch = useAppDispatch();
  const leaveTotal = useAppSelector((state) => state.attendance.resources.pendingLeaves.data?.total ?? 0);
  const regTotal = useAppSelector((state) => state.attendance.resources.pendingRegularizations.data?.total ?? 0);

  useEffect(() => {
    const load = (options) => {
      if (leaves) dispatch(fetchPendingLeaves(undefined, options));
      if (regularizations) dispatch(fetchPendingRegularizations(undefined, options));
    };
    load();
    const timer = setInterval(() => load({ force: true }), REFRESH_MS);
    return () => clearInterval(timer);
  }, [dispatch, leaves, regularizations]);

  return { "leave-approvals": leaves ? leaveTotal : 0, "regularization-approvals": regularizations ? regTotal : 0 };
}
