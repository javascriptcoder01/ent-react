// Auto leave kis type se pehle kate
import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import { useAppSelector } from "@/hooks/useAppSelector";
import { updateSettings } from "../../attendanceActions";
import { useSaveOp } from "../../hooks/useSaveOp";

const NO_ORDER = [];

export default function DeductOrder({ types }) {
  const saved = useAppSelector((state) => state.attendance.resources.settings.data.settings.leaveDeductOrder) ?? NO_ORDER;
  const [draft, setDraft] = useState(null);
  const [save, saving] = useSaveOp(updateSettings);

  const eligible = types.filter((type) => type.isActive && type.isPaid && type.autoDeduct);
  // jo order mein nahi hain wo aakhir mein (priority ke hisaab se)
  const rank = (type) => (saved.includes(type.code) ? saved.indexOf(type.code) : saved.length + Number(type.deductPriority));
  const current = [...eligible].sort((a, b) => rank(a) - rank(b)).map((type) => type.code);

  // list ya saved order badle to draft hata do
  const key = JSON.stringify([saved, eligible.map((type) => type.code)]);
  useEffect(() => setDraft(null), [key]);

  const order = draft ?? current;
  const dirty = eligible.length > 0 && JSON.stringify(order) !== JSON.stringify(saved);

  const move = (index, step) => {
    const next = [...order];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setDraft(next);
  };

  return (
    <div className="border-t border-border p-5">
      <h6 className="mb-1">Auto-deduct order</h6>
      <p className="mb-3 text-xs">Punch-in na hone par upar wali leave pehle kategi.</p>
      {!order.length && <p>Koi active, paid, auto-deduct leave type nahi hai.</p>}
      <ol className="max-w-md divide-y divide-border">
        {order.map((code, index) => (
          <li key={code} className="flex items-center gap-3 py-2">
            <span className="w-5 text-heading">{index + 1}.</span>
            <span className="flex-1">
              <b className="text-heading">{code}</b> {types.find((type) => type.code === code)?.name}
            </span>
            <Button variant="icon" icon="bx-up-arrow-alt" aria-label={`Move ${code} up`} disabled={index === 0} onClick={() => move(index, -1)} />
            <Button variant="icon" icon="bx-down-arrow-alt" aria-label={`Move ${code} down`} disabled={index === order.length - 1} onClick={() => move(index, 1)} />
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button loading={saving} disabled={!dirty} onClick={() => save({ leaveDeductOrder: order })}>Save order</Button>
        {dirty && <span className="text-xs text-warning">Order abhi save nahi hua</span>}
      </div>
      <p className="mt-4 text-xs">Maternity jaisi leave ke liye auto-deduct Off rakhein aur balance Leave Balances se dein.</p>
    </div>
  );
}
