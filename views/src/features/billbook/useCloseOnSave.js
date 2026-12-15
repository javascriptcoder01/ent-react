// useCloseOnSave.js — closes a dialog once the save it started succeeds.
// The saga bumps state.billbook.saveCount after every successful save; a failed save leaves the dialog open.
import { useEffect, useRef } from "react";
import { useAppSelector } from "@/hooks/useAppSelector";
import { selectBillbookSaveCount } from "./billbookSelectors";

/** Returns markSubmitted(): call it right before dispatching the save */
export function useCloseOnSave(onDone) {
  const saveCount = useAppSelector(selectBillbookSaveCount);
  const submittedAt = useRef(null);
  useEffect(() => {
    if (submittedAt.current !== null && saveCount > submittedAt.current) {
      submittedAt.current = null;
      onDone();
    }
  }, [saveCount, onDone]);
  return () => {
    submittedAt.current = saveCount;
  };
}
