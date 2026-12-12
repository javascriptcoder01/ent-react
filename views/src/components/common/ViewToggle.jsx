import { useState } from "react";

// Grid / List view choice, remembered per page in this browser (falls back to "list")
export function useViewMode(storageKey) {
  const [view, setView] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === "grid" ? "grid" : "list";
    } catch {
      return "list";
    }
  });
  const change = (next) => {
    setView(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* storage blocked: the choice just is not remembered */
    }
  };
  return [view, change];
}

// Two icon buttons: Grid view / List view
export default function ViewToggle({ view, onChange, label = "View", className = "" }) {
  const button = (value, icon, text) => (
    <button
      type="button"
      aria-label={text}
      title={text}
      aria-pressed={view === value}
      onClick={() => onChange(value)}
      className={`flex size-9 items-center justify-center rounded-md text-xl transition ${view === value ? "bg-primary text-white shadow-sm" : "text-text hover:bg-body"}`}
    >
      <i className={`bx ${icon}`} aria-hidden="true" />
    </button>
  );
  return (
    <div className={`inline-flex h-[38px] w-max shrink-0 items-center gap-1 rounded-md border border-border bg-surface p-0.5 ${className}`} role="group" aria-label={label}>
      {button("grid", "bx-grid-alt", "Grid view")}
      {button("list", "bx-list-ul", "List view")}
    </div>
  );
}
