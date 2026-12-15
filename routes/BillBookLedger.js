// Mounted at /api/billbook/ledger (routes/BillBook.js, after requireBillBook). Master admins only.
import express from "express";
import {
  createEntry, createParty, exportStatement, getActivity, getDailyLedger, getDashboard, getLedgerAccess, getPartyLedger, listParties,
  preventDuplicateSave, requireLedgerOwner, suggestExpenseNames, updateEntry, updateParty, voidEntry,
} from "../controllers/BillBookLedgerCtrl.js";

const router = express.Router();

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
router.post("/entries/:id/void", preventDuplicateSave, voidEntry);

router.get("/expense-names", suggestExpenseNames);
router.get("/activity", getActivity);

export { router };
