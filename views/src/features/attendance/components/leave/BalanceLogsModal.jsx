// Ek employee ki balance history (admin)
import { useEffect, useState } from "react";
import { Select } from "@/components/common/Input";
import Modal from "@/features/attendance/components/AttModal";
import Pagination from "@/components/common/Pagination";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatLeaveDate, toLocalDate } from "@/utils/attendanceTime";
import { fetchBalanceLogs } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import { Change, LOG_REASONS } from "./leaveLabels";
import ResourceTable from "@/features/attendance/components/ResourceTable";

export default function BalanceLogsModal({ row, types, timezone, onClose }) {
  const dispatch = useAppDispatch();
  const { data, params, loading } = useAppSelector(selectResource("balanceLogs"));
  const [filters, setFilters] = useState({ leaveTypeId: "", page: 1 });

  useEffect(() => {
    dispatch(fetchBalanceLogs({ empId: row.empId, ...filters, limit: 10 }));
  }, [dispatch, row.empId, filters]);

  // kisi aur employee ka purana data na dikhe
  const mine = params?.empId === row.empId ? data : null;

  const columns = [
    { key: "createdAt", header: "Date", render: (l) => <span className="whitespace-nowrap">{formatLeaveDate(toLocalDate(l.createdAt, timezone))}</span> },
    { key: "type", header: "Type", render: (l) => l.leaveType?.code },
    { key: "daysChange", header: "Change", render: (l) => <Change days={l.daysChange} /> },
    { key: "reason", header: "Reason", render: (l) => <span className="whitespace-nowrap">{LOG_REASONS[l.reason] ?? l.reason}</span> },
    { key: "note", header: "Note", render: (l) => (l.note ? <span className="block min-w-32">{l.note}</span> : "—") },
    { key: "by", header: "By", render: (l) => <span className="whitespace-nowrap">{l.createdByName ?? "System"}</span> },
  ];

  return (
    <Modal open title={`History — ${row.name}`} onClose={onClose} size="max-w-3xl">
      <Select
        label="Leave type"
        className="mb-3 max-w-xs"
        placeholder="All"
        options={types.map((t) => ({ value: t.id, label: `${t.code} — ${t.name}` }))}
        value={filters.leaveTypeId}
        onChange={(e) => setFilters({ leaveTypeId: e.target.value, page: 1 })}
      />
      <ResourceTable resourceKey="balanceLogs" columns={columns} rows={mine?.rows ?? []} loading={loading} emptyText="Koi history nahi" />
      {mine?.totalPages > 1 && (
        <Pagination page={mine.currentPage} totalPages={mine.totalPages} onChange={(page) => setFilters((c) => ({ ...c, page }))} />
      )}
    </Modal>
  );
}
