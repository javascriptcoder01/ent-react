// TabNav.jsx — common Tabs jaisa look, par active tab bahar se control hota hai (URL / state)
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";

const base = "flex items-center gap-2 px-4 py-2 font-medium whitespace-nowrap";

// tabs: [{ id, label, icon, to?, badge? }]. `to` ho to link, warna button. vertical: desktop par side menu
export default function TabNav({ tabs, active, onChange, vertical = false }) {
  const list = vertical
    ? "flex gap-1 overflow-x-auto border-b border-border px-3 pt-3 lg:flex-col lg:border-b-0 lg:p-3"
    : "flex gap-1 overflow-x-auto px-5 pt-3 md:flex-wrap";

  const look = (selected) => {
    const line = vertical ? "-mb-px border-b-2 lg:mb-0 lg:rounded-md lg:border-b-0 lg:text-left" : "border-b-2";
    const state = selected
      ? `border-primary text-primary ${vertical ? "lg:bg-primary-soft" : ""}`
      : "border-transparent";
    return `${base} ${line} ${state}`;
  };

  // mobile par active tab scroll area ke andar le aao (sirf left-right, page nahi hilta)
  const ref = useRef(null);
  useEffect(() => {
    const nav = ref.current;
    const node = nav?.querySelector('[aria-selected="true"]');
    if (node) nav.scrollLeft = node.offsetLeft - nav.offsetLeft - 16;
  }, [active]);

  return (
    <nav ref={ref} role="tablist" className={list}>
      {tabs.map((tab) => {
        const selected = tab.id === active;
        const content = (
          <>
            {tab.icon && <i className={`bx ${tab.icon} text-lg`} />}
            {tab.label}
            {tab.badge > 0 && (
              <span className="rounded-full bg-danger px-1.5 text-xs font-semibold text-white" title={`${tab.badge} pending`}>
                {tab.badge}
              </span>
            )}
          </>
        );

        return tab.to ? (
          <Link key={tab.id} to={tab.to} role="tab" aria-selected={selected} className={look(selected)}>
            {content}
          </Link>
        ) : (
          <button key={tab.id} type="button" role="tab" aria-selected={selected} className={look(selected)} onClick={() => onChange(tab.id)}>
            {content}
          </button>
        );
      })}
    </nav>
  );
}
