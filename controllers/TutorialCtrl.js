// ================= Tutorials (user manuals) =================
// Admins upload one PDF per manual ("Lead Management", "Client Management", ...); employees read it in the app or download it.
//   view   = master admin, admin.dashboard, management.tutorials or tutorials.manuals
//   manage = master admin, admin.dashboard or management.tutorials
// Files live in uploads/tutorials/ (outside public/), so every read goes through the permission check below.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { UniqueConstraintError } from "sequelize";
import { Tutorial, TUTORIAL_STATUS } from "../models/TutorialSchema.js";
import { loadUserPermissions } from "../utils/dashboardAccess.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const TUTORIAL_DIR = path.join(__dirname, "../uploads/tutorials");
export const MAX_TUTORIAL_MB = 25;

const filePath = (fileName) => path.join(TUTORIAL_DIR, path.basename(fileName));
const removeFile = (fileName) => fileName && fs.promises.unlink(filePath(fileName)).catch(() => {});

class TutorialError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function sendError(res, error, context) {
  if (error instanceof TutorialError) return res.status(error.status).json({ success: false, message: error.message });
  if (error instanceof UniqueConstraintError) return res.status(409).json({ success: false, message: "A user manual with this name already exists." });
  console.error(`[tutorials] ${context}:`, error);
  return res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
}

// ---------- Access ----------
/** Route guard: requireTutorialAccess("view") / requireTutorialAccess("manage"). Sets req.tutorialAccess = { canManage }. */
export const requireTutorialAccess = (level) => async (req, res, next) => {
  try {
    if (!req.user?.id || !req.user?.app_id) return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    const { isMaster, has } = await loadUserPermissions(req.user);
    const canManage = isMaster || has("admin", "dashboard") || has("management", "tutorials");
    const canView = canManage || has("tutorials", "manuals");
    if (!(level === "manage" ? canManage : canView)) {
      return res.status(403).json({ success: false, message: "You do not have permission to access user manuals." });
    }
    req.tutorialAccess = { canManage };
    next();
  } catch (error) {
    sendError(res, error, `access check for user ${req.user?.id}`);
  }
};

// ---------- Input ----------
function readFields(body, { partial }) {
  const fields = {};
  if (!partial || body.title !== undefined) {
    const title = String(body.title ?? "").trim().replace(/\s+/g, " ");
    if (title.length < 2 || title.length > 150) throw new TutorialError("Manual name must be 2 to 150 characters long.");
    fields.title = title;
  }
  if (body.description !== undefined) {
    const description = String(body.description).trim();
    if (description.length > 500) throw new TutorialError("Description can be at most 500 characters long.");
    fields.description = description || null;
  }
  if (body.sortOrder !== undefined && body.sortOrder !== "") {
    const sortOrder = Number(body.sortOrder);
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) throw new TutorialError("Display order must be a whole number from 0 to 9999.");
    fields.sortOrder = sortOrder;
  }
  if (body.status !== undefined && body.status !== "") {
    if (!TUTORIAL_STATUS.includes(body.status)) throw new TutorialError(`Status must be ${TUTORIAL_STATUS.join(" or ")}.`);
    fields.status = body.status;
  }
  return fields;
}

// The extension and MIME type are checked by multer; this also checks the content really is a PDF
async function assertPdf(file) {
  const handle = await fs.promises.open(file.path, "r");
  try {
    const { buffer } = await handle.read(Buffer.alloc(5), 0, 5, 0);
    if (buffer.toString("latin1") !== "%PDF-") throw new TutorialError("The uploaded file is not a valid PDF.");
  } finally {
    await handle.close();
  }
}

const toJson = (t) => ({
  id: t.id,
  title: t.title,
  description: t.description,
  originalName: t.originalName,
  fileSize: t.fileSize,
  sortOrder: t.sortOrder,
  status: t.status,
  createdBy: t.createdBy,
  updatedBy: t.updatedBy,
  createdAt: t.createdAt,
  updatedAt: t.updatedAt,
});

// Viewers only ever see Active manuals; managers see all
async function findTutorial(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new TutorialError("Invalid user manual id.");
  const where = { id, app_id: req.user.app_id };
  if (!req.tutorialAccess.canManage) where.status = "Active";
  const tutorial = await Tutorial.findOne({ where });
  if (!tutorial) throw new TutorialError("User manual not found.", 404);
  return tutorial;
}

// ---------- Read ----------
// GET /api/tutorials            -> Active manuals (all=1: every manual, managers only)
export const listTutorials = async (req, res) => {
  try {
    const showAll = req.query.all === "1" && req.tutorialAccess.canManage;
    const tutorials = await Tutorial.findAll({
      where: { app_id: req.user.app_id, ...(showAll ? {} : { status: "Active" }) },
      order: [["sortOrder", "ASC"], ["title", "ASC"]],
    });
    res.json({ success: true, tutorials: tutorials.map(toJson), canManage: req.tutorialAccess.canManage });
  } catch (error) {
    sendError(res, error, "list");
  }
};

// GET /api/tutorials/:id
export const getTutorial = async (req, res) => {
  try {
    res.json({ success: true, tutorial: toJson(await findTutorial(req)) });
  } catch (error) {
    sendError(res, error, `get ${req.params.id}`);
  }
};

// GET /api/tutorials/:id/file (shown inside the app) and /api/tutorials/:id/download (saved as "<Manual name>.pdf")
const sendPdf = (disposition) => async (req, res) => {
  try {
    const tutorial = await findTutorial(req);
    const fullPath = filePath(tutorial.fileName);
    if (!fs.existsSync(fullPath)) throw new TutorialError("The PDF file of this manual is missing on the server. Please upload it again.", 404);

    const downloadName = `${tutorial.title.replace(/[^\w\s-]/g, "").trim() || "User Manual"}.pdf`;
    res.setHeader("Cache-Control", "private, no-store");
    if (disposition === "attachment") return res.download(fullPath, downloadName);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${downloadName}"`);
    return res.sendFile(fullPath);
  } catch (error) {
    sendError(res, error, `file ${req.params.id}`);
  }
};
export const viewTutorialFile = sendPdf("inline");
export const downloadTutorialFile = sendPdf("attachment");

// ---------- Manage ----------
// POST /api/tutorials  (multipart: file, title, description?, sortOrder?, status?)
export const createTutorial = async (req, res) => {
  try {
    if (!req.file) throw new TutorialError("Please choose a PDF file to upload.");
    await assertPdf(req.file);
    const tutorial = await Tutorial.create({
      sortOrder: 0,
      status: "Active",
      ...readFields(req.body, { partial: false }),
      app_id: req.user.app_id,
      fileName: req.file.filename,
      originalName: req.file.originalname,
      fileSize: req.file.size,
      createdBy: req.user.username,
      updatedBy: req.user.username,
    });
    res.status(201).json({ success: true, message: "User manual uploaded successfully.", tutorial: toJson(tutorial) });
  } catch (error) {
    await removeFile(req.file?.filename); // nothing saved -> do not keep the uploaded file
    sendError(res, error, "create");
  }
};

// PUT /api/tutorials/:id  (multipart: any of title, description, sortOrder, status; file = replace the PDF)
export const updateTutorial = async (req, res) => {
  try {
    const tutorial = await findTutorial(req);
    const fields = readFields(req.body, { partial: true });
    const oldFile = req.file ? tutorial.fileName : null;
    if (req.file) {
      await assertPdf(req.file);
      Object.assign(fields, { fileName: req.file.filename, originalName: req.file.originalname, fileSize: req.file.size });
    }
    await tutorial.update({ ...fields, updatedBy: req.user.username });
    await removeFile(oldFile); // the replaced PDF
    res.json({ success: true, message: "User manual updated successfully.", tutorial: toJson(tutorial) });
  } catch (error) {
    await removeFile(req.file?.filename);
    sendError(res, error, `update ${req.params.id}`);
  }
};

// DELETE /api/tutorials/:id
export const deleteTutorial = async (req, res) => {
  try {
    const tutorial = await findTutorial(req);
    await tutorial.destroy();
    await removeFile(tutorial.fileName);
    res.json({ success: true, message: "User manual deleted successfully." });
  } catch (error) {
    sendError(res, error, `delete ${req.params.id}`);
  }
};
