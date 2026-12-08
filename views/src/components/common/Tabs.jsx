import { useState } from "react";

// tabs: [{ id, label, content }]. Panels stay mounted so form input survives tab switches.
export default function Tabs({ tabs }) {
  const [active, setActive] = useState(tabs[0].id);

  return (
    <div>
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border px-5 pt-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            onClick={() => setActive(tab.id)}
            className={`-mb-px border-b-2 px-4 py-2 font-medium whitespace-nowrap ${active === tab.id ? "border-primary text-primary" : "border-transparent"}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} role="tabpanel" hidden={active !== tab.id} className="p-5">
          {tab.content}
        </div>
      ))}
    </div>
  );
}
