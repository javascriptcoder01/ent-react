import { Link } from "react-router-dom";
import Button from "@/components/common/Button";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";

export const EMPTY_TEXT = "No data available yet.";

export function Skeleton({ className = "h-4 w-full", style }) {
  return <span className={`block animate-pulse rounded bg-border/60 ${className}`} style={style} aria-hidden="true" />;
}

// variant: chart | list | table | tiles
export function WidgetSkeleton({ variant = "chart" }) {
  if (variant === "list" || variant === "table")
    return (
      <div className="space-y-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  if (variant === "tiles")
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  return (
    <div className="flex h-56 items-end gap-2">
      {[40, 65, 50, 80, 60, 90, 70, 55].map((h, i) => (
        <Skeleton key={i} className="w-full" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

export function RetryState({ message, onRetry }) {
  return (
    <div className="space-y-3">
      <ErrorMessage message={message || "The data could not be loaded."} />
      {onRetry && (
        <Button variant="outline" size="sm" icon="bx-refresh" onClick={onRetry} aria-label="Retry loading this widget">
          Retry
        </Button>
      )}
    </div>
  );
}

/**
 * The frame every dashboard widget uses.
 * children: a node, or a function called only when data is ready (so it never reads missing data).
 * action: { to, label } link in the header ("View all →"); actions: any extra header node.
 */
export default function WidgetCard({
  title,
  icon,
  subtitle,
  action,
  actions,
  loading,
  error,
  onRetry,
  empty,
  emptyText = EMPTY_TEXT,
  skeleton = "chart",
  className = "",
  bodyClassName = "card-body",
  children,
}) {
  let body;
  if (loading) body = <WidgetSkeleton variant={skeleton} />;
  else if (error) body = <RetryState message={error} onRetry={onRetry} />;
  else if (empty) body = <EmptyState message={emptyText} icon="bx-bar-chart-square" />;
  else body = typeof children === "function" ? children() : children;

  const padded = loading || error || empty ? "card-body" : bodyClassName;

  return (
    <section className={`card min-w-0 ${className}`} aria-busy={loading || undefined}>
      <div className="card-header">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base">
            {icon && <i className={`bx ${icon} text-xl text-primary`} aria-hidden="true" />}
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs">{subtitle}</p>}
        </div>
        {(action || actions) && (
          <div className="flex flex-wrap items-center gap-3">
            {actions}
            {action && (
              <Link to={action.to} className="text-sm font-medium whitespace-nowrap text-primary hover:underline">
                {action.label ?? "View all"} <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        )}
      </div>
      <div className={padded}>
        {loading && <span className="sr-only">Loading {title}…</span>}
        {body}
      </div>
    </section>
  );
}
