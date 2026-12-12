import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { formatLeaveDate, formatTime12, toLocalDate } from "@/utils/attendanceTime";
import { REQUEST_STATUS } from "../attendance.constants";
import { cancelRegularization, fetchMyRegularizations, fetchSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import ConfirmModal from "../components/ConfirmModal";
import { RequestStatusBadge } from "../components/leave/leaveLabels";
import NewRegularizationModal from "../components/regularization/NewRegularizationModal";
import { useSaveOp } from "../hooks/useSaveOp";
import ResourceTable from "@/features/attendance/components/ResourceTable";
import PageState from "@/features/attendance/components/PageState";

const nowrap = (content) => <span className="whitespace-nowrap">{content}</span>;

export default function MyRegularizationsPage() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectResource("settings"));
  const { data, loading } = useAppSelector(selectResource("myRegularizations"));
  const [adding, setAdding] = useState(false);
  const [cancelling, setCancelling] = useState(null);
  const [cancel, saving] = useSaveOp(cancelRegularization);

  useEffect(() => {
    dispatch(fetchSettings());
    dispatch(fetchMyRegularizations());
  }, [dispatch]);

  if (!settings.data) return <PageState keys={["settings"]} />;
  const { timezone } = settings.data.settings;
  const range = (r) => `${formatTime12(r.requestedPunchIn)} – ${formatTime12(r.requestedPunchOut)}`;

  const columns = [
    { key: "attDate", header: "Date", render: (r) => nowrap(formatLeaveDate(r.attDate)) },
    { key: "times", header: "Maanga", render: (r) => nowrap(range(r)) },
    { key: "reason", header: "Reason", render: (r) => <span className="block min-w-40">{r.reason}</span> },
    { key: "status", header: "Status", render: (r) => <RequestStatusBadge status={r.status} /> },
    { key: "adminRemark", header: "Admin remark", render: (r) => (r.adminRemark ? <span className="block min-w-40">{r.adminRemark}</span> : "—") },
    { key: "createdAt", header: "Requested on", render: (r) => nowrap(formatLeaveDate(toLocalDate(r.createdAt, timezone))) },
    {
      key: "action",
      header: "Action",
      render: (r) =>
        r.status === REQUEST_STATUS.PENDING ? <Button size="sm" variant="outline" onClick={() => setCancelling(r)}>Cancel</Button> : "—",
    },
  ];

  return (
    <Card title="My Regularizations" bodyClassName="" actions={<Button icon="bx-plus" onClick={() => setAdding(true)}>New Request</Button>}>
      <ResourceTable resourceKey="myRegularizations" columns={columns} rows={data ?? []} loading={loading} pageSize={10} emptyText="No regularization requests found" />
      {adding && <NewRegularizationModal settings={settings.data.settings} requests={data ?? []} onClose={() => setAdding(false)} />}
      <ConfirmModal
        open={Boolean(cancelling)}
        title="Cancel Regularization Request"
        message={cancelling && `${formatLeaveDate(cancelling.attDate)} · ${range(cancelling)} · ${cancelling.reason}`}
        confirmLabel="Cancel request"
        cancelLabel="Wapas"
        loading={saving}
        onConfirm={() => cancel({ id: cancelling.id }, () => setCancelling(null))}
        onClose={() => setCancelling(null)}
      />
    </Card>
  );
}
