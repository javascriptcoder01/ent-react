import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import EmptyState from "@/components/feedback/EmptyState";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { todayInTz } from "@/utils/attendanceTime";
import { fetchLeaveTypes, fetchMyBalance, fetchSettings } from "../attendanceActions";
import { selectResource } from "../attendanceSelectors";
import BalanceHistory from "../components/leave/BalanceHistory";
import LeaveApplyForm from "../components/leave/LeaveApplyForm";
import LeaveBalanceCards from "../components/leave/LeaveBalanceCards";
import MyLeaveRequests from "../components/leave/MyLeaveRequests";
import PageState from "@/features/attendance/components/PageState";
import LoadError from "@/features/attendance/components/LoadError";

export default function MyLeavesPage() {
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectResource("settings"));
  const types = useAppSelector(selectResource("leaveTypes"));
  const balance = useAppSelector(selectResource("myBalance"));
  const [applying, setApplying] = useState(null); // { leaveTypeId }

  useEffect(() => {
    dispatch(fetchSettings());
    dispatch(fetchLeaveTypes());
    dispatch(fetchMyBalance());
  }, [dispatch]);

  if (!settings.data || !types.data || !balance.data) return <PageState keys={["settings", "leaveTypes", "myBalance"]} />;

  const timezone = settings.data.settings.timezone;
  // Active types only (the balance may also include old, deactivated types)
  const active = new Set(types.data.filter((type) => type.isActive !== false).map((type) => type.id));
  const balances = balance.data.balances.filter((row) => active.has(row.leaveTypeId));

  return (
    <>
      <LoadError keys={["settings", "leaveTypes", "myBalance"]} />
      <Card title="Leave balance" actions={<Button icon="bx-plus" onClick={() => setApplying({})}>Apply Leave</Button>}>
        {balances.length ? (
          <LeaveBalanceCards balances={balances} onApply={(leaveTypeId) => setApplying({ leaveTypeId })} />
        ) : (
          <EmptyState icon="bx-calendar-minus" message="No leave types are available yet. Please contact your administrator." />
        )}
      </Card>
      <MyLeaveRequests today={todayInTz(timezone)} timezone={timezone} />
      <BalanceHistory timezone={timezone} />
      {applying && <LeaveApplyForm balances={balances} initialTypeId={applying.leaveTypeId} onClose={() => setApplying(null)} />}
    </>
  );
}