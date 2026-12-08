export function capitalize(value, fallback = "N/A") {
  if (!value) return fallback;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function titleCase(value, fallback = "N/A") {
  if (!value) return fallback;
  return value.split(/[-_]/).map((part) => capitalize(part, "")).join(" ");
}

const isValid = (date) => !Number.isNaN(date.getTime());

export function formatDate(value, fallback = "N/A") {
  const date = new Date(value);
  return value && isValid(date) ? date.toLocaleDateString("en-GB") : fallback;
}

export function formatDateTime(value, fallback = "N/A") {
  const date = new Date(value);
  if (!value || !isValid(date)) return fallback;
  return date.toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true });
}

// yyyy-mm-dd in the user's timezone (toISOString() shifts the day before 05:30 IST)
export function toDateInput(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// datetime-local gives local time without a zone; send an exact instant to the API
export function toIsoDateTime(value) {
  const date = new Date(value);
  return value && isValid(date) ? date.toISOString() : value;
}

// JSON columns can come back as strings on some MySQL/MariaDB setups
export function parseJson(value, fallback) {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) ?? fallback;
  } catch {
    return fallback;
  }
}

export function parseJsonArray(value) {
  const parsed = parseJson(value, []);
  return Array.isArray(parsed) ? parsed : [];
}

// Picks the keys of `defaults` from a record, turning null into "" for controlled inputs
export function toFormValues(defaults, record = {}) {
  return Object.fromEntries(Object.keys(defaults).map((key) => [key, record[key] ?? defaults[key]]));
}

export function toFormData(values) {
  const formData = new FormData();
  Object.entries(values).forEach(([key, value]) => formData.append(key, value ?? ""));
  return formData;
}

// Drops empty values before building a query string
export function cleanParams(params) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined));
}

export function downloadCsv(filename, headers, rows) {
  const escape = (value) => {
    let text = String(value ?? "");
    if (/^[=+\-@]/.test(text)) text = `'${text}`; // block spreadsheet formula injection
    return `"${text.replace(/"/g, '""')}"`;
  };
  const csv = [headers, ...rows].map((row) => row.map(escape).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
