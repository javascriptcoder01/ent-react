import Badge from "@/components/common/Badge";
import { OUTCOME_TONES } from "@/utils/constants";

export default function OutcomeBadge({ outcome }) {
  return outcome ? <Badge tone={OUTCOME_TONES[outcome.toLowerCase()]}>{outcome}</Badge> : "N/A";
}
