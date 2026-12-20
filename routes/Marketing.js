import express from "express";
var router = express.Router();
import multer from "multer";
import path from "path";
import {
  saveOrUpdateClient,
  getAllClients,
  updateClientStatus,
  updateClientPriority,
  getClientById,
  checkClient,
  getClientFollowUps,
  saveClientFollowUp,
  saveClientInteraction,
  getClientInteractions,
  getAllTeamMembers,
  assignClientTeamMember,
  getClientTeamAssignments,
  removeClientTeamMember,
  uploadClientDocument,
  getClientDocuments,
  // getAllLeads, updateLeadStatus, updateLeadPriority, getLeadById, getLeadQuotations, createQuotation, saveLeadFollowUp, getLeadFollowUps, saveLeadInteraction, getLeadInteractions, assignLeadTeamMember, getLeadTeamAssignments, removeLeadTeamMember, saveLeadQuotation, updateQuotationStatus, getClientLeads,
  // updateLeadFollowUpStatus,
  updateClientFollowUpStatus,
  assignMarketingTeamMember,
  getMarketingTeamMembers,
  getSpecialMarketingDetails,
  updateMarketingTeamMember,
  getTodayFollowupClients,
  sendbulkEmail,
  getCampaignRuns,
  getAllReports,
  exportClients,
  getWaClients,
  getWaTemplates,
  syncWaTemplates,
  saveWaTemplate,
  getWaTemplateByWid,
  updateWaTemplate,
  deleteWaTemplate,
  createWaCampaign,
  getWaCampaigns,
  processWaCampaign,
  getWaCampaignRecipients,
  deleteClient,
  importClients,
  importWaReport,
  getWaBalance,
} from "../controllers/MarketingCtrl.js";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// const { LeadFollowUp } = require('../models/MarketingSchema');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, "../public/MyUploads"));
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname)); // Append timestamp to file name
  },
});
const upload = multer({ storage: storage });

const uploadSheet = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });



router.post("/saveClient", saveOrUpdateClient);

router.get("/get-clients", getAllClients);
router.get("/export-clients", exportClients);
router.post(
  "/import-clients",
  uploadSheet.single("sheet"),
  importClients
);
router.put("/update-client-status/:id", updateClientStatus);
router.put("/update-client-priority/:id", updateClientPriority);
router.get("/getClientDetails/:id", getClientById);
router.post("/check-client", checkClient);
router.post("/client-followup", saveClientFollowUp);
router.post("/client-interactions", saveClientInteraction);
router.get("/client-followups/:clientId", getClientFollowUps);
router.get("/client-interactions/:clientId", getClientInteractions);
router.get("/teamMembers", getAllTeamMembers);
router.post("/client-team", assignClientTeamMember);
router.get("/client-team/:clientId", getClientTeamAssignments);
router.delete(
  "/client-team/:clientId/team/:assignmentId",
  removeClientTeamMember
);
router.post(
  "/client-documents",
  upload.single("document"),
  uploadClientDocument
);
router.get("/client-documents/:clientId", getClientDocuments);
router.delete("/client/:id", deleteClient);
router.put("/update-client-followup-status/:id", updateClientFollowUpStatus);

// router.get("/getAllLeads", getAllLeads);
// router.put('/update-lead-status/:id', updateLeadStatus);
// router.put('/update-lead-priority/:id', updateLeadPriority);
// router.get('/leads/:id', getLeadById);
// router.post("/lead-followup",  saveLeadFollowUp);
// router.get("/lead-followups/:leadId",  getLeadFollowUps);
// router.post("/lead-interactions",saveLeadInteraction)
// router.get("/lead-interactions/:leadId", getLeadInteractions);
// router.post("/lead-team",assignLeadTeamMember)
// router.get("/lead-team/:leadId",getLeadTeamAssignments)
// router.delete('/lead-team/:leadId/team/:assignmentId',removeLeadTeamMember);
// router.post('/quotations',saveLeadQuotation)
// router.get("/quotations/:leadId",getLeadQuotations)
// router.get("/client_leads/:clientId",getClientLeads)
// router.put("/quotations/:id", updateQuotationStatus);
// router.put("/update-lead-followup-status/:followUpId", updateLeadFollowUpStatus);

router.post("/assign-employee", assignMarketingTeamMember);
router.get("/team-members", getMarketingTeamMembers);
router.get("/get-assignment/:id", getSpecialMarketingDetails);
router.put("/update-assignment/:id", updateMarketingTeamMember);

router.get("/get-followup-clients", getTodayFollowupClients);
router.post("/send-email-campaign", sendbulkEmail);
router.get("/get-campaigns", getCampaignRuns);
router.get('/get-campaign-report/:campaignId', getAllReports);

// ---------- WhatsApp Bulk ----------
router.get("/whatsapp/clients", getWaClients);
router.get("/whatsapp/templates", getWaTemplates);
router.post("/whatsapp/templates/sync", syncWaTemplates);
router.post("/whatsapp/templates", saveWaTemplate);
router.get("/whatsapp/templates/:wid", getWaTemplateByWid);
router.put("/whatsapp/templates/:wid", updateWaTemplate);
router.delete("/whatsapp/templates/:wid", deleteWaTemplate);
router.post("/whatsapp/send", createWaCampaign);
router.get("/whatsapp/balance", getWaBalance);
router.get("/whatsapp/campaigns", getWaCampaigns);
router.post("/whatsapp/campaigns/:id/process", processWaCampaign);
router.post("/whatsapp/campaigns/:id/import-report", uploadSheet.single("sheet"), importWaReport);
router.get("/whatsapp/campaigns/:id/recipients", getWaCampaignRecipients);
export { router };
