// Mounted at /api/tutorials (app.js). Logged in already (api-level authenticateUser).
import crypto from "crypto";
import fs from "fs";
import path from "path";
import express from "express";
import multer from "multer";
import {
  createTutorial, deleteTutorial, downloadTutorialFile, getTutorial, listTutorials, MAX_TUTORIAL_MB, requireTutorialAccess,
  TUTORIAL_DIR, updateTutorial, viewTutorialFile,
} from "../controllers/TutorialCtrl.js";

const router = express.Router();

// Same multer flow as the other uploads; PDFs only
fs.mkdirSync(TUTORIAL_DIR, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, TUTORIAL_DIR),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.pdf`),
  }),
  limits: { fileSize: MAX_TUTORIAL_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const isPdf = file.mimetype === "application/pdf" && path.extname(file.originalname).toLowerCase() === ".pdf";
    cb(isPdf ? null : new multer.MulterError("LIMIT_UNEXPECTED_FILE", "file"), isPdf);
  },
});

// multer errors -> a clear 400 instead of the generic error page
const uploadPdf = (req, res, next) =>
  upload.single("file")(req, res, (error) => {
    if (!error) return next();
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? `The PDF is too large. The maximum size is ${MAX_TUTORIAL_MB} MB.`
        : error.code === "LIMIT_UNEXPECTED_FILE"
          ? "Only PDF files can be uploaded."
          : "The file could not be uploaded.";
    return res.status(400).json({ success: false, message });
  });

const view = requireTutorialAccess("view");
const manage = requireTutorialAccess("manage");

router.get("/", view, listTutorials);
router.get("/:id", view, getTutorial);
router.get("/:id/file", view, viewTutorialFile);
router.get("/:id/download", view, downloadTutorialFile);
router.post("/", manage, uploadPdf, createTutorial);
router.put("/:id", manage, uploadPdf, updateTutorial);
router.delete("/:id", manage, deleteTutorial);

export { router };
