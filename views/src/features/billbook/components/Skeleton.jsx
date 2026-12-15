// Grey placeholder block while the dashboard loads (never show zeros before the data arrives)
export default function Skeleton({ className = "h-4 w-full" }) {
  return <span className={`block animate-pulse rounded bg-border/60 ${className}`} aria-hidden="true" />;
}
