// Common DataTable + attendance wala error state
import DataTable from "@/components/common/DataTable";
import { useAppSelector } from "@/hooks/useAppSelector";
import LoadError from "./LoadError";

export default function ResourceTable({ resourceKey, ...props }) {
  const failed = useAppSelector((state) => Boolean(state.attendance.resources[resourceKey].error));
  return failed ? <LoadError keys={[resourceKey]} className="m-5" /> : <DataTable {...props} />;
}
