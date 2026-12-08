// Data na aaye to: permission wala message, ya error + "Dobara try karein"
import Button from "@/components/common/Button";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { retryResource } from "../attendanceActions";

// keys: attendance resources ke naam
export default function LoadError({ keys, className = "" }) {
  const dispatch = useAppDispatch();
  // string / primitive selectors: bewajah re-render nahi
  const failed = useAppSelector((state) => keys.filter((key) => state.attendance.resources[key].error).join(","));
  const first = failed.split(",")[0];
  const message = useAppSelector((state) => state.attendance.resources[first]?.error);
  const forbidden = useAppSelector((state) => state.attendance.resources[first]?.errorCode === "FORBIDDEN");

  if (!failed) return null;
  if (forbidden) return <ErrorMessage tone="warning" message="Aapko is section ki permission nahi hai" className={className} />;

  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <ErrorMessage message={message} />
      <Button size="sm" variant="outline" icon="bx-refresh" onClick={() => failed.split(",").forEach((key) => dispatch(retryResource(key)))}>
        Dobara try karein
      </Button>
    </div>
  );
}
