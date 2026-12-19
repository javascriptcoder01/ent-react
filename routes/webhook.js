// routes/webhook.js  (replaces the temporary logging-only version)
import express from "express";
import fs from "fs";
import path from "path";
import { Op } from "sequelize";
import { toIndianMobile } from "../config/whatsapp.js";
import { WaCampaignRecipient } from "../models/MgmtSchema.js";
import { mapStatus, nextState, parseEvent } from "../utils/waStatus.js";

const router = express.Router();
const LOG_FILE = path.join(process.cwd(), "authkey-webhook.log");

// Authkey may send JSON, form data or a GET with a query string, so accept all of them
router.all(
    "/authkey",
    express.json({ type: ["application/json", "text/json"], limit: "1mb" }),
    express.urlencoded({ extended: true, limit: "1mb" }),
    async (req, res) => {
        const expected = process.env.WA_WEBHOOK_TOKEN;
        if (!expected || req.query.token !== expected) return res.status(401).json({ success: false });

        const { token, ...query } = req.query; // never write the secret to the log
        const event = parseEvent(query, req.body);
        const target = mapStatus(event.status);

        // Raw copy of every event, so a wrong field name can be found later
        const line = JSON.stringify({ at: new Date().toISOString(), method: req.method, query, body: req.body, parsed: event, target });
        console.log("AUTHKEY WEBHOOK:", line);
        fs.appendFile(LOG_FILE, line + "\n", () => { });

        try {
            const mobile = toIndianMobile(event.mobile);
            if (mobile && target) {
                // Newest row of this number that is still in a sent / delivered / read state
                const row = await WaCampaignRecipient.findOne({
                    where: { mobile, status: { [Op.in]: ["sent", "delivered", "read"] } },
                    order: [["id", "DESC"]],
                });
                const change = row && nextState(row.status, target, event.reason);
                if (change) await row.update(change);
            }
        } catch (error) {
            console.error("Authkey webhook update failed:", error.message); // still answer 200 below, so Authkey does not retry
        }

        return res.status(200).json({ success: true });
    }
);

export { router };