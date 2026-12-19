// routes/WaWebhook.js  (NEW file) - TEMPORARY: only records what Authkey sends, changes nothing in the database.
import express from "express";
import fs from "fs";
import path from "path";

const router = express.Router();
const LOG_FILE = path.join(process.cwd(), "authkey-webhook.log");

// Authkey may send JSON, form data or a GET with a query string, so accept all of them
router.all(
    "/authkey",
    express.json({ type: ["application/json", "text/json"], limit: "1mb" }),
    express.urlencoded({ extended: true, limit: "1mb" }),
    (req, res) => {
        const expected = process.env.WA_WEBHOOK_TOKEN;
        if (!expected || req.query.token !== expected) return res.status(401).json({ success: false });

        const { token, ...query } = req.query; // never write the secret to the log
        const line = JSON.stringify({
            at: new Date().toISOString(),
            method: req.method,
            query,
            body: req.body,
        });

        console.log("AUTHKEY WEBHOOK:", line); // <-- the console.log you asked about
        fs.appendFile(LOG_FILE, line + "\n", () => { }); // also kept in a file, in case console logs are hard to reach

        return res.status(200).json({ success: true }); // answer quickly so Authkey does not retry
    }
);

export { router };