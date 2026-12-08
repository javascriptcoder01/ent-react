import Badge from "@/components/common/Badge";
import Card from "@/components/common/Card";
import { useServerNow } from "../../hooks/useServerNow";

const CATEGORY = {
  WORKING: { label: "Working", tone: "success" },
  HOLIDAY: { label: "Holiday", tone: "primary" },
  WEEK_OFF: { label: "Week off", tone: "neutral" },
};

// har second sirf yahi component re-render hota hai
export default function TodayHeader({ today, loadedAt }) {
  const now = useServerNow(today.serverTime, loadedAt);
  const format = (options) => new Intl.DateTimeFormat("en-IN", { timeZone: today.timezone, ...options }).format(now);
  const category = CATEGORY[today.category] ?? CATEGORY.WORKING;
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone: today.timezone,
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(now);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-3xl font-semibold text-heading tabular-nums">{clock}</p>
          <p>
            {format({ weekday: "long" })}, {format({ day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <Badge tone={category.tone}>{category.label}</Badge>
      </div>
    </Card>
  );
}
