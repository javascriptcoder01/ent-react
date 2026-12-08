// attendanceEffect.js — status badalne par balance par kya asar hoga (sirf preview; asli hisaab server karta hai)
const NAMES = { PRESENT: "PRESENT", LEAVE: "LEAVE", ABSENT: "ABSENT", HOLIDAY: "HOLIDAY", WEEK_OFF: "WEEK OFF" };

// { status, dayType, leaveTypeCode } -> "LEAVE (CL)", "PRESENT Half"
export function statusText({ status, dayType, leaveTypeCode } = {}) {
  if (!status) return "koi record nahi";
  if (status === "PRESENT") return `PRESENT ${dayType === "HALF" ? "Half" : "Full"}`;
  if (status === "LEAVE") {
    const half = dayType === "HALF" ? " Half" : "";
    return `LEAVE${half}${leaveTypeCode ? ` (${leaveTypeCode})` : ""}`;
  }
  return NAMES[status] ?? status;
}

/**
 * current: { status, dayType, leaveDays, leaveTypeCode, leaveIsPaid } (record na ho to null / {})
 * next: { status, dayType, leaveTypeCode } — LEAVE mein code khali = "Auto"
 * available: chune hue type ka balance (pata na ho to undefined)
 */
export function balanceEffects({ current, next, halfRemainder, available }) {
  // unpaid leave mein balance kata hi nahi tha
  const refund = current?.leaveIsPaid === false ? 0 : Number(current?.leaveDays ?? 0);
  const code = current?.leaveTypeCode ?? "leave";
  const back = refund > 0 ? [`${refund} din ${code} balance wapas aayega`] : [];

  if (next.status === "LEAVE") {
    if (!next.leaveTypeCode) return [...back, "1 din deduct order se katega (balance na ho to save nahi hoga)"];
    // wahi type, utna hi din: net kuch nahi badalta
    if (next.leaveTypeCode === code && refund === 1) return [];
    const left = available === undefined ? undefined : Number(available) + (next.leaveTypeCode === code ? refund : 0);
    const note = left === undefined ? "" : ` (available ${left})`;
    return [...back, `1 din ${next.leaveTypeCode} katega${note}`];
  }
  if (next.status === "PRESENT" && next.dayType === "HALF") {
    return [...back, halfRemainder ? "aadha din balance se katega (balance ho to)" : "half day par balance nahi katega (setting Off hai)"];
  }
  return back;
}

export function effectLine(args) {
  const effects = balanceEffects(args);
  return `${statusText(args.current ?? {})} → ${statusText(args.next)}: ${effects.join(" · ") || "Koi balance change nahi"}`;
}
