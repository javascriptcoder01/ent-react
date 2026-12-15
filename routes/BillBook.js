// Mounted at /api/billbook (app.js). authenticateUser already runs for every /api route.
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import multer from "multer";
import {
  ATTACHMENT_ERROR,
  createAccount,
  createCategory,
  createEntry,
  deleteAccount,
  deleteCategory,
  deleteEntry,
  exportEntries,
  getAccess,
  getAccounts,
  getCategories,
  getDashboard,
  getDeletedEntries,
  getEntries,
  getEntry,
  recordPayment,
  requireBillBook,
  requireBillBookAdmin,
  restoreEntry,
  searchParties,
  updateAccount,
  updateCategory,
  updateEntry,
} from "../controllers/BillBookCtrl.js";
import { router as ledgerRouter } from "./BillBookLedger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Bill copies: same disk storage as routes/Marketing.js (public/MyUploads, Date.now() + extension); PDF or image, up to 5 MB
const ATTACHMENT_TYPES = { ".pdf": ["application/pdf"], ".jpg": ["image/jpeg"], ".jpeg": ["image/jpeg"], ".png": ["image/png"], ".webp": ["image/webp"] };
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, "../public/MyUploads")),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const allowed = ATTACHMENT_TYPES[path.extname(file.originalname).toLowerCase()];
    const ok = Boolean(allowed?.includes(file.mimetype));
    cb(ok ? null : new multer.MulterError("LIMIT_UNEXPECTED_FILE", "attachment"), ok);
  },
});

// Optional "attachment" file; a wrong type or size answers 400 instead of the generic error page
const uploadAttachment = (req, res, next) =>
  upload.single("attachment")(req, res, (error) => (error ? res.status(400).json({ success: false, message: ATTACHMENT_ERROR }) : next()));

const router = express.Router();

// Every Bill Book route needs access (admin or permission management -> "billbook")
router.use(requireBillBook);

router.get("/access", getAccess);

// Categories
router.get("/categories", getCategories);
router.post("/categories", requireBillBookAdmin, createCategory);
router.put("/categories/:id", requireBillBookAdmin, updateCategory);
router.delete("/categories/:id", requireBillBookAdmin, deleteCategory);

// Accounts
router.get("/accounts", getAccounts);
router.post("/accounts", requireBillBookAdmin, createAccount);
router.put("/accounts/:id", requireBillBookAdmin, updateAccount);
router.delete("/accounts/:id", requireBillBookAdmin, deleteAccount);

// Parties (clients, vendors, employees) for the entry form
router.get("/parties", searchParties);

// Entries routes - BB3 (/entries/deleted is registered before /entries/:id)
router.get("/entries", getEntries);
router.get("/entries/deleted", requireBillBookAdmin, getDeletedEntries);
router.get("/entries/:id", getEntry);
router.post("/entries", uploadAttachment, createEntry);
router.put("/entries/:id", uploadAttachment, updateEntry);
router.post("/entries/:id/payment", recordPayment);
router.post("/entries/:id/restore", requireBillBookAdmin, restoreEntry);
router.delete("/entries/:id", deleteEntry);
router.get("/export", exportEntries);

// Dashboard route - BB4
router.get("/dashboard", getDashboard);

// Personal Daily Ledger (master admins only) - routes/BillBookLedger.js
router.use("/ledger", ledgerRouter);

export { router };
