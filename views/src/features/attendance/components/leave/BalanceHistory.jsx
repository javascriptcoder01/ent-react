// Employee ki balance history (band/khulne wala)
import { useEffect, useState } from "react";
import Pagination from "@/components/common/Pagination";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatLeaveDate, toLocalDate } from "@/utils/attendanceTime";
import { fetchMyBalanceLogs } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import { Change, LOG_REASONS } from "./leaveLabels";
import ResourceTable from "@/features/attendance/components/ResourceTable";

function Logs({ timezone }) {
  const dispatch = useAppDispatch();
  const { data, loading } = useAppSelector(selectResource("myBalanceLogs"));
  const [page, setPage] = useState(1);

  useEffect(() => {
    dispatch(fetchMyBalanceLogs({ page, limit: 10 }));
  }, [dispatch, page]);

  const columns = [
    { key: "createdAt", header: "Date", render: (l) => <span className="whitespace-nowrap">{formatLeaveDate(toLocalDate(l.createdAt, timezone))}</span> },
    { key: "type", header: "Leave type", render: (l) => l.leaveType?.code },
    { key: "daysChange", header: "Change", render: (l) => <Change days={l.daysChange} /> },
    { key: "reason", header: "Reason", render: (l) => <span className="whitespace-nowrap">{LOG_REASONS[l.reason] ?? l.reason}</span> },
    { key: "note", header: "Note", render: (l) => (l.note ? <span className="block min-w-40">{l.note}</span> : "—") },
  ];

  return (
    <>
      <ResourceTable resourceKey="myBalanceLogs" columns={columns} rows={data?.rows ?? []} loading={loading} emptyText="Abhi koi history nahi" />
      {data?.totalPages > 1 && <Pagination page={data.currentPage} totalPages={data.totalPages} onChange={setPage} />}
    </>
  );
}

export default function BalanceHistory({ timezone }) {
  const [open, setOpen] = useState(false);

  return (
    <section className="card">
      <button type="button" className="flex w-full items-center justify-between px-5 py-4" aria-expanded={open} onClick={() => setOpen(!open)}>
        <h5 className="text-base">Balance history</h5>
        <i className={`bx ${open ? "bx-chevron-up" : "bx-chevron-down"} text-xl`} />
      </button>
      {open && <div className="border-t border-border"><Logs timezone={timezone} /></div>}
    </section>
  );
}
