import { useMemo } from "react";
import { selectPermissions } from "@/features/auth/authSelectors";
import { useAppSelector } from "@/hooks/useAppSelector";

// Same permission shape buildMenu() uses: permissions[module] = ["itemKey", ...]
export function usePermissions() {
  const permissions = useAppSelector(selectPermissions);
  return useMemo(() => {
    const list = (module) => (Array.isArray(permissions?.[module]) ? permissions[module] : []);
    const has = (module, item) => list(module).includes(item);
    // Admin dashboard users see every widget
    const isAdmin = has("admin", "dashboard");
    const can = (module, item) => isAdmin || has(module, item);
    const canAny = (pairs = []) => pairs.some(([module, item]) => can(module, item));
    const hasAny = Object.keys(permissions ?? {}).some((module) => list(module).length > 0);
    return { has, can, canAny, isAdmin, hasAny };
  }, [permissions]);
}

/**
 * Renders children only when the user has the module item.
 * <PermissionGate module="sales" item="leads">  or  <PermissionGate anyOf={[["sales", "leads"], ["marketing", "todaysfollowup"]]}>
 */
export default function PermissionGate({ module, item, anyOf, fallback = null, children }) {
  const { can, canAny } = usePermissions();
  const allowed = anyOf ? canAny(anyOf) : can(module, item);
  return allowed ? children : fallback;
}
