// useSaveOp.js — saga wala mutation chalao; success hone par hi callback (modal band karne ke liye)
import { useCallback, useEffect, useRef } from "react";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { selectLastResult, selectSaving } from "../attendanceSelectors";

export function useSaveOp(action) {
  const op = action.type.split("/")[1];
  const dispatch = useAppDispatch();
  const saving = useAppSelector(selectSaving(op));
  const result = useAppSelector(selectLastResult(op));
  const pending = useRef(null);

  useEffect(() => {
    if (saving || !pending.current) return;
    const done = pending.current;
    pending.current = null;
    if (result) done(result); // fail hua to result nahi hota
  }, [saving, result]);

  const run = useCallback(
    (payload, onSuccess) => {
      pending.current = onSuccess ?? null;
      dispatch(action(payload));
    },
    [action, dispatch],
  );

  return [run, saving];
}
