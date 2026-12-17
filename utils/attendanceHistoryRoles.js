// ================= Role shown in the attendance History "By" column =================
// attendance_history.changedBy holds an employee id (null = system job). The History table shows the role of that user.
import { Employee } from "../models/HrSchema.js";

// Master users are "Admin"; everyone else shows their designation (desg), or "Employee" when none is set
export const roleLabel = (employee) => (employee.master ? "Admin" : String(employee.desg ?? "").trim() || "Employee");

/**
 * Adds changedByRole to each history row:
 *   changedBy null       -> "System"
 *   changedBy = employee -> "Admin" / designation / "Employee"
 *   employee not found   -> null (the screen shows a dash)
 * Accepts plain objects or Sequelize rows. One query for all rows.
 */
export async function addChangedByRole(appId, rows) {
    const plain = rows.map((row) => (typeof row.toJSON === "function" ? row.toJSON() : row));
    const ids = [...new Set(plain.map((row) => row.changedBy).filter((id) => id !== null && id !== undefined))];
    const employees = ids.length ? await Employee.findAll({ where: { app_id: appId, id: ids }, attributes: ["id", "master", "desg"], raw: true }) : [];
    const roles = new Map(employees.map((employee) => [employee.id, roleLabel(employee)]));

    return plain.map((row) => ({
        ...row,
        changedByRole: row.changedBy === null || row.changedBy === undefined ? "System" : roles.get(row.changedBy) ?? null,
    }));
}