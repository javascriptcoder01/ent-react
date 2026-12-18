// Place in: backend utils/clientImport.js
// Reads a client Excel / CSV file (same columns as the Export) and returns rows ready to save.
import moment from "moment";
import * as XLSX from "xlsx";

export const MAX_IMPORT_ROWS = 5000;
const REQUIRED_HEADERS = ["client name", "type", "phone"];

export class ImportFileError extends Error { }

const text = (value) => {
    if (value === null || value === undefined) return "";
    const out = String(value).trim();
    return ["null", "undefined"].includes(out.toLowerCase()) ? "" : out;
};

// "Corporate Client" -> "corporate-client" (reverse of the Export's capitalize)
const enumValue = (value) => text(value).toLowerCase().replace(/\s+/g, "-");

const DATE_FORMATS = ["DD-MM-YYYY", "YYYY-MM-DD", "DD/MM/YYYY", "D-M-YYYY", "D/M/YYYY"];

// undefined = invalid, null = blank, string = YYYY-MM-DD
const dateValue = (value) => {
    if (value instanceof Date) {
        const d = moment(value);
        return d.isValid() ? d.format("YYYY-MM-DD") : undefined;
    }
    const raw = text(value);
    if (!raw) return null;
    const d = moment(raw, DATE_FORMATS, true);
    return d.isValid() ? d.format("YYYY-MM-DD") : undefined;
};

// Export writes: "Name (Designation) - Contact; Name2 - Contact2"
const parsePoc = (value) =>
    text(value)
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
            const cut = part.lastIndexOf(" - ");
            const who = cut >= 0 ? part.slice(0, cut) : part;
            const contact = cut >= 0 ? part.slice(cut + 3).trim() : "";
            const match = who.match(/^(.*?)\s*\((.*)\)$/);
            return { name: (match ? match[1] : who).trim(), designation: match ? match[2].trim() : "", contact };
        });

// Export writes: "Service - DD-MM-YYYY; Service2"
const parseServices = (value) =>
    text(value)
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
            const cut = part.lastIndexOf(" - ");
            if (cut >= 0) {
                const date = moment(part.slice(cut + 3).trim(), "DD-MM-YYYY", true);
                if (date.isValid()) return { service: part.slice(0, cut).trim(), serviceDate: date.format("YYYY-MM-DD") };
            }
            return { service: part, serviceDate: "" };
        });

// Same rule as saveOrUpdateClient: one client = same name + phone
export const clientKey = (name, phone) => `${text(name).toLowerCase()}|${text(phone)}`;

export function parseClientSheet(buffer, { existingKeys, username }) {
    let rows;
    try {
        const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "", blankrows: false });
    } catch {
        throw new ImportFileError("Could not read the file. Upload an .xlsx or .csv file.");
    }

    const [headerRow = [], ...dataRows] = rows;
    const col = {};
    headerRow.forEach((h, i) => {
        const key = text(h).toLowerCase();
        if (key && !(key in col)) col[key] = i;
    });

    const missing = REQUIRED_HEADERS.filter((h) => !(h in col));
    if (missing.length) {
        throw new ImportFileError(
            `This does not look like an exported client file. Missing column(s): ${missing.join(", ")}.`
        );
    }
    if (!dataRows.length) throw new ImportFileError("The file has no client rows.");
    if (dataRows.length > MAX_IMPORT_ROWS) {
        throw new ImportFileError(`The file has ${dataRows.length} rows. The limit is ${MAX_IMPORT_ROWS} per upload.`);
    }

    const get = (row, header) => (header in col ? row[col[header]] : "");
    const seen = new Set(existingKeys);
    const toCreate = [];
    const duplicates = [];
    const errors = [];
    const today = moment().format("YYYY-MM-DD");

    dataRows.forEach((row, i) => {
        const line = i + 2; // row number as shown in Excel
        const clientName = text(get(row, "client name"));
        const phoneNumber = text(get(row, "phone"));
        const clientType = enumValue(get(row, "type"));

        const problems = [];
        if (!clientName) problems.push("Client Name is missing");
        if (!phoneNumber) problems.push("Phone is missing");
        if (!clientType) problems.push("Type is missing");

        const registrationDate = dateValue(get(row, "reg. date"));
        const clientSince = dateValue(get(row, "client since"));
        if (registrationDate === undefined) problems.push("Reg. Date is invalid (use DD-MM-YYYY)");
        if (clientSince === undefined) problems.push("Client Since is invalid (use DD-MM-YYYY)");

        if (problems.length) {
            errors.push({ row: line, name: clientName, phone: phoneNumber, reason: problems.join("; ") });
            return;
        }

        const key = clientKey(clientName, phoneNumber);
        if (seen.has(key)) {
            duplicates.push({ row: line, name: clientName, phone: phoneNumber });
            return;
        }
        seen.add(key);

        const priority = enumValue(get(row, "priority"));
        toCreate.push({
            clientType,
            registrationDate: registrationDate || today,
            clientName,
            phoneNumber,
            secondaryPhone: text(get(row, "secondary phone")) || null,
            email: text(get(row, "email")) || null,
            address1: text(get(row, "address 1")) || null,
            address2: text(get(row, "address 2")) || null,
            state: text(get(row, "state")) || null,
            city: text(get(row, "city")) || null,
            postalCode: text(get(row, "postal code")) || null,
            country: text(get(row, "country")) || "India",
            clientCategory: enumValue(get(row, "category")) || null,
            clientSource: enumValue(get(row, "source")) || "other",
            preferredContact: enumValue(get(row, "preferred contact")) || null,
            preferredTime: enumValue(get(row, "preferred time")),
            clientRequirements: text(get(row, "requirements")) || null,
            clientStatus: enumValue(get(row, "status")) || "prospect",
            priority: priority || "medium",
            clientSince: clientSince || null,
            gstNumber: text(get(row, "gst number")) || null,
            panNumber: text(get(row, "pan number")) || null,
            internalNotes: text(get(row, "internal notes")) || null,
            pocDetails: parsePoc(get(row, "poc details")),
            serviceDetails: parseServices(get(row, "service details")),
            createdBy: username, // the importing user owns the clients (access rules use createdBy)
        });
    });

    return { total: dataRows.length, toCreate, duplicates, errors };
}