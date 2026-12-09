// Small list / table widgets shared by the admin and user dashboards
import Badge from "@/components/common/Badge";
import { MENU } from "@/routes/routeConfig";
import { LEAD_STATUS_TONES, PRIORITY_TONES } from "@/utils/constants";
import DashTable from "./DashTable";
import { formatDate, formatDayMonth, formatNumber, formatTime, timeAgo } from "./formatters";

const EVENT_LABELS = { corporate: "Corporate", travel: "Travel", wedding: "Wedding", conference: "Conference", exhibition: "Exhibition", concert: "Concert", sports: "Sports", other: "Other" };
export const eventLabel = (key) => EVENT_LABELS[key] ?? key;

const PRIORITY_ICONS = { urgent: "bxs-zap", high: "bx-chevrons-up", medium: "bx-minus", low: "bx-chevron-down" };
export function PriorityBadge({ priority }) {
  return (
    <Badge tone={PRIORITY_TONES[priority] ?? "neutral"}>
      <i className={`bx ${PRIORITY_ICONS[priority] ?? "bx-minus"}`} aria-hidden="true" /> {priority}
    </Badge>
  );
}

const LEAD_STATUS_LABELS = { new: "New", in_progress: "In Progress", follow_up: "Follow-Up", closed_won: "Closed Won", closed_lost: "Closed Lost" };
export function LeadStatusBadge({ status }) {
  return <Badge tone={LEAD_STATUS_TONES[status] ?? "neutral"}>{LEAD_STATUS_LABELS[status] ?? status}</Badge>;
}

const EVENT_STATUS = {
  confirmed: { tone: "success", icon: "bx-check-circle", label: "Confirmed" },
  tentative: { tone: "warning", icon: "bx-time", label: "Tentative" },
  enquiry: { tone: "info", icon: "bx-help-circle", label: "Enquiry" },
};

// items: [{ id, client, title, time, owner?, priority, overdue?, module? }]
export function FollowupList({ items, showOwner = true }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((f) => (
        <li key={f.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
          <div className={`w-20 shrink-0 text-xs tabular-nums ${f.overdue ? "text-danger" : ""}`}>
            <p className="font-semibold">{formatTime(f.time)}</p>
            {f.overdue && (
              <p className="flex items-center gap-0.5 font-medium">
                <i className="bx bx-error-circle" aria-hidden="true" /> Overdue · {formatDayMonth(f.time)}
              </p>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-heading">{f.client}</p>
            <p className="truncate text-xs">
              {f.title}
              {showOwner && f.owner ? ` · ${f.owner}` : ""}
              {f.module ? ` · ${f.module === "marketing" ? "Marketing" : "Sales"}` : ""}
            </p>
          </div>
          <PriorityBadge priority={f.priority} />
        </li>
      ))}
    </ul>
  );
}

// rows: [{ lead_id, date, client, event_type, venue, city, people, status, owner? }]
export function EventTable({ rows, showOwner = false }) {
  const columns = [
    { key: "date", header: "Date", render: (e) => <span className="whitespace-nowrap">{formatDate(e.date)}</span> },
    { key: "client", header: "Client", render: (e) => <span className="font-medium text-heading">{e.client}</span> },
    { key: "event_type", header: "Event", render: (e) => eventLabel(e.event_type) },
    { key: "venue", header: "Venue / City", render: (e) => <span className="whitespace-nowrap">{e.venue}, {e.city}</span> },
    { key: "people", header: "People", align: "right", render: (e) => formatNumber(e.people) },
    ...(showOwner ? [{ key: "owner", header: "Owner" }] : []),
    {
      key: "status",
      header: "Status",
      render: (e) => {
        const s = EVENT_STATUS[e.status] ?? EVENT_STATUS.enquiry;
        return (
          <Badge tone={s.tone}>
            <i className={`bx ${s.icon}`} aria-hidden="true" /> {s.label}
          </Badge>
        );
      },
    },
  ];
  return <DashTable columns={columns} rows={rows} rowKey={(e) => `${e.lead_id}-${e.date}`} caption="Upcoming events" />;
}

const MODULE_ICONS = { sales: MENU.sales.icon, marketing: MENU.marketing.icon, hr: MENU.hr.icon, management: MENU.management.icon, accounts: MENU.accounts.icon };

// items: [{ id, module, actor?, text, at }]
export function ActivityFeed({ items }) {
  return (
    <ol className="space-y-3">
      {items.map((a) => (
        <li key={a.id} className="flex items-start gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-base text-primary" title={a.module}>
            <i className={`bx ${MODULE_ICONS[a.module] ?? "bx-bell"}`} aria-hidden="true" />
            <span className="sr-only">{a.module}</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-heading">
              {a.actor && <span className="font-semibold">{a.actor} </span>}
              {a.text}
            </p>
            <p className="text-xs">
              <time dateTime={a.at}>{timeAgo(a.at)}</time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// Small counter tile with an icon; optional link
export function CounterTile({ icon, label, value, tone = "primary" }) {
  const tones = { primary: "bg-primary-soft text-primary", success: "bg-success/15 text-success", warning: "bg-warning/15 text-warning", danger: "bg-danger/15 text-danger", info: "bg-info/15 text-info", neutral: "bg-body text-text" };
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-md border border-border px-3 py-2.5">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-md text-xl ${tones[tone]}`} aria-hidden="true">
        <i className={`bx ${icon}`} />
      </span>
      <div className="min-w-0">
        <p className="text-lg leading-tight font-semibold text-heading tabular-nums">{value}</p>
        <p className="truncate text-xs">{label}</p>
      </div>
    </div>
  );
}
