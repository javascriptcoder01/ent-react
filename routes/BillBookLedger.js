// routes/BillBook.js
import path from "path";
import express from "express";
import multer from "multer";
import {
  createEntry, createParty, exportStatement, getActivity, getDailyLedger, getDashboard, getLedgerAccess, getPartyLedger, listParties,
  MAX_RECEIPT_MB, preventDuplicateSave, requireLedgerOwner, setEntryMode, suggestExpenseNames, updateEntry, updateParty, viewReceipt, voidEntry,
} from "../controllers/BillBookLedgerCtrl.js";

const router = express.Router();

// UPI receipt: JPEG / JPG / PDF, one file, up to 5 MB. Kept in memory and saved into the database by the controller
// (same flow as the tutorial PDFs). The controller also checks the real file type.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RECEIPT_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = ["image/jpeg", "application/pdf"].includes(file.mimetype) && [".jpg", ".jpeg", ".pdf"].includes(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new multer.MulterError("LIMIT_UNEXPECTED_FILE", "receipt"), ok);
  },
});

// multer errors -> a clear 400 instead of the generic error page
const uploadReceipt = (req, res, next) =>
  upload.single("receipt")(req, res, (error) => {
    if (!error) return next();
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? `The receipt is too large. The maximum size is ${MAX_RECEIPT_MB} MB.`
        : error.code === "LIMIT_UNEXPECTED_FILE"
          ? "Only JPEG, JPG or PDF files are allowed."
          : "The receipt could not be uploaded.";
    return res.status(400).json({ success: false, message });
  });

// Private: every ledger route checks the owner on the server
router.use(requireLedgerOwner);

router.get("/access", getLedgerAccess);
router.get("/dashboard", getDashboard);

router.get("/parties", listParties);
router.post("/parties", preventDuplicateSave, createParty);
router.get("/parties/:id", getPartyLedger);
router.put("/parties/:id", preventDuplicateSave, updateParty);
router.get("/parties/:id/statement", exportStatement);

router.get("/daily", getDailyLedger);
router.post("/entries", preventDuplicateSave, createEntry);
router.put("/entries/:id", preventDuplicateSave, updateEntry);
router.put("/entries/:id/mode", preventDuplicateSave, uploadReceipt, setEntryMode);
router.get("/entries/:id/receipt", viewReceipt);
router.post("/entries/:id/void", preventDuplicateSave, voidEntry);

router.get("/expense-names", suggestExpenseNames);
router.get("/activity", getActivity);

export { router };