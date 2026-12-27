import "dotenv/config"; // must stay first: other modules read process.env on import
import createError from "http-errors";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import cookieParser from "cookie-parser";
import logger from "morgan";

import { con } from "./db.js";
import { router as EnT } from "./routes/EnT.js";
import { router as HR } from "./routes/HR.js";
import { router as Mgmt } from "./routes/Mgmt.js";
import { router as Marketing } from "./routes/Marketing.js";
import { router as Sales } from "./routes/Sales.js";
import { router as Attendance } from "./routes/Attendance.js";
import { router as BillBook } from "./routes/BillBook.js";
import { router as UserDashboard } from "./routes/UserDashboard.js";
import { router as AdminDashboard } from "./routes/AdminDashboard.js";
import { router as Tutorial } from "./routes/Tutorial.js";
import { router as stockRouter } from "./routes/StockRoutes.js";
import { authenticateUser } from "./middleware/authentication.js";
import { startAttendanceJobs } from "./jobs/index.js";
import { router as waWebhookRouter } from "./routes/webhook.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.join(__dirname, "views", "dist"); // React production build

const app = express();

app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public"))); // uploads, images, json

// ---------- REST API (everything lives under /api) ----------
const api = express.Router();

app.use("/api/webhooks", waWebhookRouter);
api.use((req, res, next) => {
  if (["/login", "/logoutFromEverywhere"].includes(req.path)) {
    return next(); // Skip authentication for these routes
  }
  authenticateUser(req, res, next);
});

api.use("/", EnT);
api.use("/hr", HR);
api.use("/management", Mgmt);
api.use("/marketing", Marketing);
api.use("/sales", Sales);
api.use("/attendance", Attendance);
api.use("/billbook", BillBook);
api.use("/stock", stockRouter);
api.use("/user-dashboard", UserDashboard);
api.use("/admin-dashboard", AdminDashboard);
api.use("/tutorials", Tutorial);
api.use((req, res, next) => next(createError(404)));

app.use("/api", api);
startAttendanceJobs();

// ---------- React app ----------
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res) => res.sendFile(path.join(clientDist, "index.html")));
}

// catch 404 and forward to error handler
app.use((req, res, next) => next(createError(404)));

// error handler (JSON; the React app renders its own error pages)
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  const message = status >= 500 && req.app.get("env") !== "development" ? "Internal server error" : err.message;
  res.status(status).json({ success: false, message });
});

// bin/www creates its own server, so only listen here when it is not the entry point
const startedByWww = /[\\/]bin[\\/]www(\.js)?$/.test(process.argv[1] || "");

if (!startedByWww) {
  const port = process.env.PORT || 3000;
  app.listen(port, async () => {
    console.log(`Server started at PORT ${port}`);
    await con();
  });
}

export default app;
