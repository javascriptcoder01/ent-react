// Shared bits of the Tutorials (user manuals) pages

export const MAX_PDF_MB = 25; // same limit as the server (controllers/TutorialCtrl.js)

// Suggested manual names on the upload form; any other name can be typed
export const MANUAL_NAME_SUGGESTIONS = [
  "Lead Management",
  "Client Management",
  "Vendor Management",
  "Hotel Management",
  "Attendance Management",
  "WhatsApp Campaigns",
  "Employee Management",
];

export const TUTORIAL_STATUSES = [
  { value: "Active", label: "Active (visible to employees)" },
  { value: "Inactive", label: "Inactive (hidden)" },
];

/** Manuals whose name contains the search text (case-insensitive) */
export const searchByName = (manuals, search) => {
  const query = search.trim().toLowerCase();
  return query ? manuals.filter((t) => t.title.toLowerCase().includes(query)) : manuals;
};

export function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

/** Returns an error message for a chosen file, or "" when it is a PDF within the size limit. */
export function pdfFileError(file) {
  if (!file) return "";
  if (!/\.pdf$/i.test(file.name)) return "Only PDF files can be uploaded.";
  if (file.size > MAX_PDF_MB * 1024 * 1024) return `The PDF is too large. The maximum size is ${MAX_PDF_MB} MB.`;
  return "";
}
