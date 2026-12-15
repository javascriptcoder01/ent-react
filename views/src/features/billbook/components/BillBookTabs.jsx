// Tab bar in the same style as components/common/Tabs, but driven by the URL (?tab=), which the shared Tabs cannot do
export default function BillBookTabs({ tabs, active, onChange }) {
  return (
    <div role="tablist" aria-label="Bill Book sections" className="flex gap-1 overflow-x-auto border-b border-border px-5 pt-3">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          onClick={() => onChange(tab.id)}
          className={`-mb-px flex items-center gap-1.5 border-b-2 px-4 py-2 font-medium whitespace-nowrap ${active === tab.id ? "border-primary text-primary" : "border-transparent"}`}
        >
          <i className={`bx ${tab.icon}`} aria-hidden="true" />
          {tab.label}
        </button>
      ))}
    </div>
  );
}
