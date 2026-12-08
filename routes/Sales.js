import express from "express";
var router = express.Router();
import multer from "multer";
import path from "path";
import { assignSalesTeamMember, getSalesTeamMembers, getSpecialSalesDetails, updateSalesTeamMember, getAllLeads, updateLeadStatus, updateLeadPriority, getLeadById, saveLeadFollowUp, getLeadFollowUps, saveLeadInteraction, getLeadInteractions, assignLeadTeamMember, removeLeadTeamMember, saveLeadQuotation, getLeadQuotations, getClientLeads, updateQuotationStatus, updateLeadFollowUpStatus, getLeadTeamAssignments, saveClientAndLead, exportLeads, getTodayFollowupLeads } from "../controllers/SalesCtrl.js";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));


const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, "../public/MyUploads"));
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname)); // Append timestamp to file name
  },
});
const upload = multer({ storage: storage });




router.post('/assign-employee', assignSalesTeamMember)
router.get('/team-members', getSalesTeamMembers)
router.get('/get-assignment/:id', getSpecialSalesDetails)
router.put('/update-assignment/:id', updateSalesTeamMember)


router.get("/getAllLeads", getAllLeads);
router.get("/export-leads", exportLeads);
router.put('/update-lead-status/:id', updateLeadStatus);
router.put('/update-lead-priority/:id', updateLeadPriority);
router.get('/leads/:id', getLeadById);
router.post("/lead-followup", saveLeadFollowUp);
router.get("/lead-followups/:leadId", getLeadFollowUps);
router.post("/lead-interactions", saveLeadInteraction)
router.get("/lead-interactions/:leadId", getLeadInteractions);
router.post("/lead-team", assignLeadTeamMember)
router.get("/lead-team/:leadId", getLeadTeamAssignments)
router.delete('/lead-team/:leadId/team/:assignmentId', removeLeadTeamMember);
router.post('/quotations', saveLeadQuotation)
router.get("/quotations/:leadId", getLeadQuotations)
router.get("/client_leads/:clientId", getClientLeads)
router.put("/quotations/:id", updateQuotationStatus);
router.put("/update-lead-followup-status/:followUpId", updateLeadFollowUpStatus);
router.post("/saveLead", saveClientAndLead);
router.get("/get-followup-leads", getTodayFollowupLeads);

export { router };
