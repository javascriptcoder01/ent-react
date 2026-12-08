// ================= Attendance permissions =================
// Existing model files import nahi karte; employees / userpermissions par seedha raw query.
import { QueryTypes } from "sequelize";
import { sequelize } from "../db.js";
import { AttendancePermission } from "../models/attendancePermission.model.js";
import {
    ALL_ATT_PERMISSION_KEYS,
    DEFAULT_EMPLOYEE_PERMISSIONS,
    getAuthUser,
    PERMISSION_JSON_KEY,
} from "../config/attendance.js";
import { AttendanceError, attendanceErrorHandler } from "../utils/attendanceResponse.js";

const KNOWN = new Set(ALL_ATT_PERMISSION_KEYS);

// JSON ke andar kahin bhi: ["KEY"], { KEY: true }, ya nested
function collectKeys(node, found = new Set()) {
    if (typeof node === "string") {
        if (KNOWN.has(node)) found.add(node);
    } else if (Array.isArray(node)) {
        node.forEach((item) => collectKeys(item, found));
    } else if (node && typeof node === "object") {
        for (const [key, value] of Object.entries(node)) {
            if (KNOWN.has(key) && [true, 1, "true"].includes(value)) found.add(key);
            else collectKeys(value, found);
        }
    }
    return found;
}

function parseJson(value) {
    if (typeof value !== "string") return value;
    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

// userpermissions JSON mein attendance ka kuch likha hai to array, warna null
function permissionsFromJson(permissionsJson) {
    const data = parseJson(permissionsJson);

    // "attendance" key hai to wahi final hai (khali = koi access nahi)
    if (data && typeof data === "object" && !Array.isArray(data) && Object.hasOwn(data, PERMISSION_JSON_KEY)) {
        return [...collectKeys(data[PERMISSION_JSON_KEY])];
    }
    const found = collectKeys(data);
    return found.size ? [...found] : null;
}

export const resolveEmployeePermissions = (permissionsJson) =>
    permissionsFromJson(permissionsJson) ?? [...DEFAULT_EMPLOYEE_PERMISSIONS];

// Order: admin > attendance_permissions row > userpermissions > default
function decidePermissions({ isAdmin, ownPermissions, userPermissionsJson }) {
    const answer = (source, permissions) => ({ isAdmin, permissions, source });

    if (isAdmin) return answer("ADMIN", [...ALL_ATT_PERMISSION_KEYS]);
    if (ownPermissions !== undefined) return answer("ATTENDANCE_TABLE", [...collectKeys(ownPermissions)]);

    const fromJson = permissionsFromJson(userPermissionsJson);
    return fromJson ? answer("USERPERMISSIONS", fromJson) : answer("DEFAULT", [...DEFAULT_EMPLOYEE_PERMISSIONS]);
}

const select = (sql, replacements) => sequelize.query(sql, { replacements, type: QueryTypes.SELECT });

async function findEmployee(empId, appId) {
    const [employee] = await select(
        "SELECT id, name, master, status FROM employees WHERE id = :empId AND app_id = :appId LIMIT 1",
        { empId, appId },
    );
    return employee;
}

// Ek ya kai employees ke permissions, 2 queries mein. employees = [{ id, master }]
// return: Map<empId, { isAdmin, permissions, source }>
export async function getPermissionsForEmployees(appId, employees) {
    const isAdmin = (employee) => Number(employee.master) === 1;
    const ids = employees.filter((e) => !isAdmin(e)).map((e) => Number(e.id));
    const own = new Map();
    const legacy = new Map();

    if (ids.length) {
        const [ownRows, legacyRows] = await Promise.all([
            AttendancePermission.findAll({ where: { appId, empId: ids } }),
            select(
                "SELECT emp_id, permissions FROM userpermissions WHERE app_id = :appId AND emp_id IN (:ids) ORDER BY id",
                { appId, ids: ids.map(String) }, // userpermissions.emp_id STRING hai
            ),
        ]);
        ownRows.forEach((row) => own.set(row.empId, row.permissions));
        legacyRows.forEach((row) => legacy.set(Number(row.emp_id), row.permissions)); // latest row jeetegi
    }

    return new Map(
        employees.map((e) => [
            Number(e.id),
            decidePermissions({
                isAdmin: isAdmin(e),
                ownPermissions: own.get(Number(e.id)),
                userPermissionsJson: legacy.get(Number(e.id)) ?? null,
            }),
        ]),
    );
}

// Employee is app mein na ho to null
export async function getEffectivePermissions(appId, empId) {
    const employee = await findEmployee(empId, appId);
    if (!employee) return null;
    return (await getPermissionsForEmployees(appId, [employee])).get(Number(employee.id));
}

export async function loadAttendanceAccess(req) {
    if (req.attendanceAccess) return req.attendanceAccess;

    const auth = getAuthUser(req);
    if (!auth) throw new AttendanceError(401, "Unauthorized: Please log in", "AUTH_REQUIRED");

    const employee = await findEmployee(auth.empId, auth.appId);
    if (!employee || (employee.status !== null && Number(employee.status) === 0)) {
        throw new AttendanceError(403, "Employee not found or inactive", "FORBIDDEN");
    }

    const effective = (await getPermissionsForEmployees(auth.appId, [employee])).get(Number(employee.id));
    const permissions = new Set(effective.permissions);

    req.attendanceAccess = {
        empId: auth.empId,
        appId: auth.appId,
        name: employee.name,
        isAdmin: effective.isAdmin,
        source: effective.source,
        permissions,
        has: (key) => permissions.has(key),
    };
    return req.attendanceAccess;
}

// anyOf mein se koi ek permission chahiye; kuch na do to sirf access load hota hai
export const requireAttendancePermission =
    (...anyOf) =>
    async (req, res, next) => {
        try {
            const access = await loadAttendanceAccess(req);
            if (anyOf.length && !anyOf.some(access.has)) {
                throw new AttendanceError(403, "You do not have permission for this action", "FORBIDDEN");
            }
            next();
        } catch (err) {
            attendanceErrorHandler(err, req, res, next);
        }
    };

export const attachAttendanceAccess = requireAttendancePermission();
