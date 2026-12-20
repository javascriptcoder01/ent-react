// routes/webhook.js  (replaces the temporary logging-only version)
import express from "express";
import fs from "fs";
import path from "path";
import { Op } from "sequelize";
import { toIndianMobile } from "../config/whatsapp.js";
import { WaCampaignRecipient } from "../models/MgmtSchema.js";
import { friendlyReason, mapStatus, nextState, parseEvent } from "../utils/waStatus.js";

const router = express.Router();
const LOG_FILE = path.join(process.cwd(), "authkey-webhook.log");

// Authkey drops the "?token=..." part when it POSTs, so the token is accepted in the path too:
//   https://erp.anantahospitality.com/api/webhooks/authkey/<token>      (use this one in Authkey)
//   https://erp.anantahospitality.com/api/webhooks/authkey?token=<token> (still works, e.g. in a browser test)
// JSON, form data or a GET with a query string are all accepted.
router.all(
    ["/authkey", "/authkey/:token"],
    express.json({ type: ["application/json", "text/json"], limit: "1mb" }),
    express.urlencoded({ extended: true, limit: "1mb" }),
    async (req, res) => {
        const expected = process.env.WA_WEBHOOK_TOKEN;
        const given = req.params.token ?? req.query.token;
        if (!expected || given !== expected) {
            console.log("AUTHKEY WEBHOOK rejected (token missing or wrong):", req.method, JSON.stringify(req.body ?? {}).slice(0, 300));
            return res.status(401).json({ success: false });
        }

        const { token, ...query } = req.query; // never write the secret to the log
        const event = parseEvent(query, req.body);
        const target = mapStatus(event.status);

        // Raw copy of every event, so a wrong field name can be found later
        const line = JSON.stringify({ at: new Date().toISOString(), method: req.method, query, body: req.body, parsed: event, target });
        // console.log("AUTHKEY WEBHOOK:", line);
        fs.appendFile(LOG_FILE, line + "\n", () => { });

        try {
            const mobile = toIndianMobile(event.mobile);
            if (mobile && target) {
                // Newest row of this number that is still in a sent / delivered / read state
                const row = await WaCampaignRecipient.findOne({
                    where: { mobile, status: { [Op.in]: ["sent", "delivered", "read"] } },
                    order: [["id", "DESC"]],
                });
                const change = row && nextState(row.status, target, friendlyReason(event.reason));
                if (change) await row.update(change);
            }
        } catch (error) {
            console.error("Authkey webhook update failed:", error.message); // still answer 200 below, so Authkey does not retry
        }

        return res.status(200).json({ success: true });
    }
);

export { router };