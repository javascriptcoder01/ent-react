// dayStatus.js — ek din ka status key + label + colour (calendar, list, badge sab yahin se)
import { ATT_SOURCE, ATT_STATUS, DAY_TYPE, STATUS_META } from "../attendance.constants";

const BEFORE_JOINING = { label: "Joining se pehle", tone: "none" };

export const SOURCE_LABELS = {
  [ATT_SOURCE.GEO]: "Punch",
  [ATT_SOURCE.SYSTEM]: "Auto (system)",
  [ATT_SOURCE.ADMIN]: "Admin ne mark kiya",
  [ATT_SOURCE.REGULARIZATION]: "Regularization",
  [ATT_SOURCE.LEAVE]: "Leave",
  [ATT_SOURCE.CALENDAR]: "Calendar",
};

// PRESENT + HALF ka apna colour hai
export const statusKey = ({ status, dayType, state }) =>
  status === ATT_STATUS.PRESENT && dayType === DAY_TYPE.HALF ? "HALF" : status || state || "NOT_MARKED";

export function statusMeta(day) {
  const key = statusKey(day);
  const meta = STATUS_META[key] ?? BEFORE_JOINING;
  const halfLeave = key === ATT_STATUS.LEAVE && day.dayType === DAY_TYPE.HALF;
  return { key, tone: meta.tone, label: halfLeave ? "Half Day Leave" : meta.label };
}
