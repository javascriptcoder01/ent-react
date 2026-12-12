// attendanceEffect.js — preview of how a status change affects the leave balance (preview only; the server does the actual calculation)
const NAMES = { PRESENT: "PRESENT", LEAVE: "LEAVE", ABSENT: "ABSENT", HOLIDAY: "HOLIDAY", WEEK_OFF: "WEEK OFF" };

// { status, dayType, leaveTypeCode } -> "LEAVE (CL)", "PRESENT Half"
export function statusText({ status, dayType, leaveTypeCode } = {}) {
  if (!status) return "No record";
  if (status === "PRESENT") return `PRESENT ${dayType === "HALF" ? "Half" : "Full"}`;
  if (status === "LEAVE") {
    const half = dayType === "HALF" ? " Half" : "";
    return `LEAVE${half}${leaveTypeCode ? ` (${leaveTypeCode})` : ""}`;
  }
  return NAMES[status] ?? status;
}

/**
 * current: { status, dayType, leaveDays, leaveTypeCode, leaveIsPaid } (null / {} when there is no record)
 * next: { status, dayType, leaveTypeCode } — for LEAVE, an empty code means "Auto"
 * available: balance of the selected leave type (undefined if not known)
 */
export function balanceEffects({ current, next, halfRemainder, available }) {
  // Unpaid leave never deducted any balance
  const refund = current?.leaveIsPaid === false ? 0 : Number(current?.leaveDays ?? 0);
  const code = current?.leaveTypeCode ?? "leave";
  const back = refund > 0 ? [`${refund} ${refund > 1 ? "days" : "day"} of ${code} balance will be restored`] : [];

  if (next.status === "LEAVE") {
    if (!next.leaveTypeCode) return [...back, "1 day will be deducted using the leave deduction order (cannot be saved if the balance is insufficient)"];
    // Same type and same days: no net change
    if (next.leaveTypeCode === code && refund === 1) return [];
    const left = available === undefined ? undefined : Number(available) + (next.leaveTypeCode === code ? refund : 0);
    const note = left === undefined ? "" : ` (${left} available)`;
    return [...back, `1 day of ${next.leaveTypeCode} will be deducted${note}`];
  }
  if (next.status === "PRESENT" && next.dayType === "HALF") {
    return [
      ...back,
      halfRemainder
        ? "Half a day will be deducted from the leave balance (if available)"
        : "No balance will be deducted for the half day (setting is off)",
    ];
  }
  return back;
}

export function effectLine(args) {
  const effects = balanceEffects(args);
  return `${statusText(args.current ?? {})} → ${statusText(args.next)}: ${effects.join(" · ") || "No change to leave balance"}`;
}