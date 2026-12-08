// Leave Balances page + bulk opening balance button
import { useState } from "react";
import Button from "@/components/common/Button";
import LeaveBalancesPage from "../../pages/LeaveBalancesPage";
import BulkOpeningBalance from "./BulkOpeningBalance";

export default function LeaveBalancesSection() {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button icon="bx-group" onClick={() => setOpen(true)}>Opening balance (bulk)</Button>
      </div>
      <LeaveBalancesPage />
      {open && <BulkOpeningBalance onClose={() => setOpen(false)} />}
    </div>
  );
}
