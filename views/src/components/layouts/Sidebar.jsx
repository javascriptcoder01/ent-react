import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { buildMenu } from "@/routes/routeConfig";
import { selectPermissions } from "@/features/auth/authSelectors";
import { useAppSelector } from "@/hooks/useAppSelector";

function MenuGroup({ group, onNavigate }) {
  const { pathname } = useLocation();
  const containsActive = group.items.some((item) => item.href.toLowerCase() === pathname.toLowerCase());
  const [open, setOpen] = useState(containsActive);

  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`flex w-full items-center gap-3 rounded-md px-3 py-2 hover:bg-body ${containsActive ? "font-semibold text-primary" : "text-heading"}`}>
        <i className={`bx ${group.icon} text-xl`} />
        <span className="flex-1 text-left">{group.name}</span>
        <i className={`bx ${open ? "bx-chevron-down" : "bx-chevron-right"}`} />
      </button>
      {open && (
        <ul className="mt-1 space-y-1 pl-8">
          {group.items.map((item) => (
            <li key={item.key}>
              <NavLink to={item.href} end onClick={onNavigate} className={({ isActive }) => `block rounded-md px-3 py-1.5 ${isActive ? "bg-primary-soft font-medium text-primary" : "hover:bg-body"}`}>
                {item.name}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export default function Sidebar({ open, onClose }) {
  const permissions = useAppSelector(selectPermissions);

  return (
    <>
      {open && <div className="no-print fixed inset-0 z-30 bg-black/40 xl:hidden" onClick={onClose} />}
      <aside className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-surface shadow-card transition-transform xl:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between px-5 py-4">
          <Link to="/">
            <img src="/images/trvme-logo.png" alt="Company Logo" className="h-10" />
          </Link>
          <button type="button" className="btn btn-icon xl:hidden" onClick={onClose} aria-label="Close menu">
            <i className="bx bx-chevron-left" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-6 [scrollbar-width:thin]">
          <ul className="space-y-1">
            {buildMenu(permissions).map((group) => (
              <MenuGroup key={group.key} group={group} onNavigate={onClose} />
            ))}
          </ul>
        </nav>
      </aside>
    </>
  );
}
