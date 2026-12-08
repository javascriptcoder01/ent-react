// useAttendancePermission.js — UI ke liye; asli check server karta hai
import { useCallback, useEffect } from "react";
import { useStore } from "react-redux";
import { fetchMyPermissions } from "@/features/attendance/attendanceActions";
import { selectIsAttendanceAdmin, selectMyAttendancePermissions, selectResource } from "@/features/attendance/attendanceSelectors";
import { useAppDispatch } from "./useAppDispatch";
import { useAppSelector } from "./useAppSelector";

const selectMine = selectResource("myPermissions");

export function useAttendancePermission() {
  const dispatch = useAppDispatch();
  const store = useStore();
  const permissions = useAppSelector(selectMyAttendancePermissions);
  const isAdmin = useAppSelector(selectIsAttendanceAdmin);
  const loaded = useAppSelector((state) => Boolean(selectMine(state).loadedAt));

  useEffect(() => {
    // store se taaza state: ek saath kai components mount hon to bhi ek hi request
    const { loadedAt, loading } = selectMine(store.getState());
    if (!loadedAt && !loading) dispatch(fetchMyPermissions());
  }, [dispatch, store]);

  const can = useCallback((key) => isAdmin || permissions.includes(key), [isAdmin, permissions]);
  const canAny = useCallback((...keys) => keys.some(can), [can]);

  return { can, canAny, isAdmin, loaded };
}
