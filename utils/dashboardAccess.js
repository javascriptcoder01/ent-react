// ================= Dashboard access =================
// Who may open which dashboard, decided on the server from the logged-in user (never from the query).
//   admin   = employees.master = 1, or permission admin.dashboard
//   revenue = admin, or permission sales.revenue
import { QueryTypes } from "sequelize";
import { sequelize } from "../db.js";

const select = (sql, replacements) => sequelize.query(sql, { replacements, type: QueryTypes.SELECT });

// MariaDB (live) returns JSON columns as strings, MySQL (local) as objects
function parsePermissions(value) {
  if (typeof value !== "string") return value ?? {};
  try {
    return JSON.parse(value) ?? {};
  } catch {
    return {};
  }
}

/**
 * The logged-in user's menu permissions (userpermissions.permissions = { module: ["item", ...] }).
 * -> { isMaster, has(module, item) }. Also used by controllers/TutorialCtrl.js.
 */
export async function loadUserPermissions({ id, app_id: appId }) {
  const [employee] = await select("SELECT master FROM employees WHERE id = :id AND app_id = :appId LIMIT 1", { id, appId });
  const [row] = await select("SELECT permissions FROM userpermissions WHERE emp_id = :empId AND app_id = :appId LIMIT 1", {
    empId: String(id),
    appId,
  });

  const permissions = parsePermissions(row?.permissions);
  const has = (module, item) => Array.isArray(permissions[module]) && permissions[module].includes(item);
  return { isMaster: Number(employee?.master) === 1, has };
}

export async function getDashboardAccess(user) {
  const { isMaster, has } = await loadUserPermissions(user);
  const isAdmin = isMaster || has("admin", "dashboard");

  return { isAdmin, canViewRevenue: isAdmin || has("sales", "revenue") };
}

/**
 * Route guard: requireDashboardAccess("isAdmin") / requireDashboardAccess("canViewRevenue")
 * Puts the result on req.dashboardAccess for the controller.
 */
export const requireDashboardAccess = (flag) => async (req, res, next) => {
  try {
    if (!req.user?.id || !req.user?.app_id) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }
    const access = await getDashboardAccess(req.user);
    if (!access[flag]) {
      return res.status(403).json({ success: false, message: "You do not have permission to view this dashboard." });
    }
    req.dashboardAccess = access;
    next();
  } catch (error) {
    console.error(`[dashboard] access check failed for user ${req.user?.id}:`, error);
    res.status(500).json({ success: false, message: "Could not check dashboard permission." });
  }
};
