// ================= Attendance API response helpers =================

export function sendSuccess(res, data, message = "Success", status = 200, meta) {
    return res.status(status).json({ success: true, message, data, ...(meta !== undefined ? { meta } : {}) });
}

export function sendError(res, status, message, code = "ERROR", errors = []) {
    return res.status(status).json({ success: false, message, code, errors });
}

export class AttendanceError extends Error {
    constructor(status, message, code = "ERROR", errors = []) {
        super(message);
        this.name = "AttendanceError";
        this.status = status;
        this.code = code;
        this.errors = errors;
    }
}

// Express 4 async errors khud nahi pakadta
export const asyncHandler = (fn) => (req, res, next) =>
    Promise.resolve()
        .then(() => fn(req, res, next))
        .catch(next);

export function attendanceErrorHandler(err, req, res, next) {
    if (res.headersSent) return next(err);
    if (err instanceof AttendanceError) return sendError(res, err.status, err.message, err.code, err.errors);
    if (err?.name === "SequelizeUniqueConstraintError") return sendError(res, 409, "Record already exists", "DUPLICATE");
    return next(err); // baaki errors global handler ke paas
}
