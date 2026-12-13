// Mounted at /api/user-dashboard (app.js). Logged in already (api-level authenticateUser).
import express from "express";
import { getMyDashboard, getMyRevenueDashboard } from "../controllers/UserDashboardCtrl.js";
import { requireDashboardAccess } from "../utils/dashboardAccess.js";

const router = express.Router();

// Any logged-in user: their own home dashboard
router.get("/overview", getMyDashboard);
router.get("/revenue", requireDashboardAccess("canViewRevenue"), getMyRevenueDashboard);

export { router };
