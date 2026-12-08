import { Link } from "react-router-dom";
import Card from "@/components/common/Card";
import EmptyState from "@/components/feedback/EmptyState";
import { ATTENDANCE_BASE_PATH } from "../../attendance.constants";

// linkTo = null: kisi aur ka balance, sirf chips
export default function LeaveBalanceCard({ balance, linkTo = `${ATTENDANCE_BASE_PATH}/my-leaves` }) {
  const Chip = linkTo ? Link : "span";
  const types = balance.filter((type) => type.isPaid);

  return (
    <Card title="Leave balance">
      {!types.length && <EmptyState icon="bx-calendar-minus" message="Koi leave type nahi hai" />}
      <div className="flex flex-wrap gap-2">
        {types.map((type) => (
          <Chip
            key={type.leaveTypeId}
            to={linkTo ?? undefined}
            title={type.name}
            className="rounded-full bg-primary-soft px-4 py-1.5 font-medium text-primary"
          >
            {type.code} {Number(type.closing)}
          </Chip>
        ))}
      </div>
    </Card>
  );
}
