import Badge from "@/components/common/Badge";
import { BADGE_TONES, STATUS_LABELS } from "../billbook.constants";

export const TypeBadge = ({ type }) => <Badge tone={BADGE_TONES[type]}>{type === "CREDIT" ? "Credit" : "Debit"}</Badge>;
export const StatusBadge = ({ status }) => <Badge tone={BADGE_TONES[status]}>{STATUS_LABELS[status] ?? status}</Badge>;

// Category colour dot + name
export const CategoryName = ({ category }) =>
  category ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color || "#94a3b8" }} aria-hidden="true" />
      {category.name}
    </span>
  ) : (
    "N/A"
  );
