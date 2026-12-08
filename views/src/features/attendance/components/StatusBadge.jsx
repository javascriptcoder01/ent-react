import Badge from "@/components/common/Badge";
import { statusMeta } from "./dayStatus";

const BADGE_TONES = { green: "success", amber: "warning", blue: "info", red: "danger", purple: "primary" };

// day = { status, dayType, state }
export default function StatusBadge({ day }) {
  const { label, tone } = statusMeta(day);
  return label ? <Badge tone={BADGE_TONES[tone] ?? "neutral"}>{label}</Badge> : null;
}
