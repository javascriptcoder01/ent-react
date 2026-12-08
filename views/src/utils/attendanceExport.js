// attendanceExport.js — monthly report ki Excel file (saare pages)
import { attendanceApi } from "@/api/services/attendance.api";
import { monthLabel } from "@/utils/attendanceTime";

export const otHours = (minutes) => Math.round((Number(minutes ?? 0) / 60) * 100) / 100;

// table aur Excel dono ke columns yahin se
export const REPORT_COLUMNS = [
  ["fullDays", "Full"],
  ["halfDays", "Half"],
  ["leaveDays", "Leave"],
  ["absentDays", "Absent"],
  ["holidays", "Holiday"],
  ["weekOffs", "Week off"],
  ["paidDays", "Paid"],
  ["lopDays", "LOP"],
  ["lateCount", "Late"],
  ["otMinutes", "OT (h)"],
  ["notMarked", "Not marked"],
];

export const reportValue = (row, key) => (key === "otMinutes" ? otHours(row.otMinutes) : Number(row[key] ?? 0));

async function fetchAllRows(params) {
  const rows = [];
  let page = 1;
  let totalPages = 1;
  do {
    const { data } = await attendanceApi.getReport({ ...params, page, limit: 200 });
    rows.push(...data.rows);
    totalPages = data.totalPages;
    page += 1;
  } while (page <= totalPages);
  return rows;
}

export async function exportAttendanceReport({ month, search, dept }) {
  const [rows, XLSX] = await Promise.all([fetchAllRows({ month, search, dept }), import("xlsx")]);
  const sheet = XLSX.utils.aoa_to_sheet([
    [`Attendance Report — ${monthLabel(month)}`],
    ["Employee", "Username", "Department", ...REPORT_COLUMNS.map(([, header]) => header)],
    ...rows.map((row) => [row.name, row.username, row.dept ?? "", ...REPORT_COLUMNS.map(([key]) => reportValue(row, key))]),
  ]);
  sheet["!cols"] = [{ wch: 24 }, { wch: 16 }, { wch: 16 }, ...REPORT_COLUMNS.map(() => ({ wch: 10 }))];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, month);
  XLSX.writeFile(book, `Attendance-Report-${month}.xlsx`);
}
