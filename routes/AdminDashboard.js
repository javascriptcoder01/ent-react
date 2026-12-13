// Mounted at /api/admin-dashboard (app.js). Logged in already (api-level authenticateUser).
import express from "express";
import { getAdminDashboard, getRevenueDashboard } from "../controllers/AdminDashboardCtrl.js";
import { requireDashboardAccess } from "../utils/dashboardAccess.js";

const router = express.Router();

router.get("/overview", requireDashboardAccess("isAdmin"), getAdminDashboard);
router.get("/revenue", requireDashboardAccess("isAdmin"), getRevenueDashboard);

export { router };
