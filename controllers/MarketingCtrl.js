import { Employee } from "../models/HrSchema.js";
import {
  Client,
  ClientFollowUp,
  ClientInteraction,
  ClientTeamAssignment,
  ClientDocument,
  ClientService,
  // Lead,
  // LeadFollowUp,
  // LeadInteraction,
  // LeadTeamAssignment,
  // LeadQuotation,
  MarketingTeam,
  CampaignRun,
} from "../models/MarketingSchema.js"; // Adjust the path based on your project structure
import { Op, fn, col } from "sequelize";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { sequelize } from "../db.js";
import {
  SalesTeam,
  Lead,
  LeadTeamAssignment,
} from "../models/SalesSchema.js";
import moment from "moment";
import * as XLSX from "xlsx";
// const { sendMarketingEmail } = require("../mail_client");
import mailchimp from "@mailchimp/mailchimp_marketing";
import md5 from "md5";
import superagent from "superagent";

import { randomUUID } from "node:crypto";
import { WaTemplate, WaCampaign, WaCampaignRecipient } from "../models/MgmtSchema.js";
import {
  BATCH_SIZE,
  MAX_DELAY_MS,
  MAX_RECIPIENTS,
  PACED_BUDGET_MS,
  countVariables,
  fetchBalance,
  COST_PER_MESSAGE,
  assertBalance,
  fetchTemplates,
  isAuthkeyConfigured,
  pickTemplate,
  sendBatch,
  toIndianMobile,
  validateTemplate,
} from "../config/whatsapp.js";
import { ImportFileError, clientKey, parseClientSheet } from "../utils/marketing.js";
import { ReportFileError, parseAuthkeyReport, planUpdates } from "../utils/waReport.js";
import { GENERIC_FAIL } from "../utils/waStatus.js";

const MY_UPLOADS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/MyUploads");
// configure SDK 
mailchimp.setConfig({
  apiKey: process.env.MAILCHIMP_API_KEY,
  server: process.env.MAILCHIMP_SERVER,
});

// MarketingTeam.states is a JSON column; MariaDB returns it as a string
const toStateList = (value) => {
  let states = value;
  if (typeof states === "string") {
    try { states = JSON.parse(states); } catch { /* single state code */ }
  }
  return [states].flat().filter(Boolean);
};

// Client access rule. Marketing team member: own clients + clients in assigned states (or no state).
// Others: only own clients. It is ANDed with the filters, so a filter can never widen access.
const withClientAccess = async (req, filters) => {
  const member = await MarketingTeam.findOne({
    where: { app_id: req.user.app_id, employee_id: req.user.id },
    attributes: ["states"],
  });
  const own = { createdBy: req.user.username };
  const access = member
    ? {
      [Op.or]: [
        own,
        { state: { [Op.or]: [{ [Op.in]: toStateList(member.states) }, { [Op.is]: null }] } },
      ],
    }
    : own;
  return { ...filters, [Op.and]: [...(filters[Op.and] ?? []), access] };
};

// Admin = Employee.master (same rule as the Attendance module)
const isAdminUser = async (req) => {
  const employee = await Employee.findOne({
    where: { id: req.user.id, app_id: req.user.app_id },
    attributes: ["master"],
  });
  return Boolean(employee?.master);
};

export const saveOrUpdateClient = async (req, res) => {
  console.log(req.body);
  try {
    const appId = req.user?.app_id;
    const username = req.user.username;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const {
      id,
      clientType,
      registrationDate,
      clientName,
      phoneNumber,
      secondaryPhone,
      email,
      address1,
      address2,
      state,
      city,
      postalCode,
      country,
      clientCategory,
      clientSource,
      preferredContact,
      preferredTime,
      clientRequirements,
      clientStatus,
      priority,
      clientSince,
      gstNumber,
      panNumber,
      internalNotes,
      pocDetails,
      serviceDetails,
    } = req.body;

    // Required fields validation
    if (
      !clientType ||
      !clientName ||
      !phoneNumber

    ) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    // Format arrays
    const formattedPocDetails = Array.isArray(pocDetails) ? pocDetails : [];
    const formattedServiceDetails = Array.isArray(serviceDetails)
      ? serviceDetails
      : [];

    // Check for duplicate client only if it's a new entry
    if (!id) {
      const existingClient = await Client.findOne({
        where: {
          clientName,
          phoneNumber,
          app_id: appId,
        },
      });

      if (existingClient) {
        return res.status(400).json({
          success: false,
          message: "Client with the same name and phone number already exists",
        });
      }
    }

    const clientData = {
      app_id: appId,
      clientType,
      registrationDate:
        registrationDate || new Date().toISOString().split("T")[0],
      clientName,
      phoneNumber,
      secondaryPhone,
      email,
      address1,
      address2,
      state,
      city,
      postalCode,
      country: country || "India",
      clientCategory,
      clientSource: clientSource || "other",
      preferredContact,
      preferredTime: preferredTime || "",
      clientRequirements,
      clientStatus: clientStatus || "prospect",
      priority: priority || "medium",
      clientSince: clientSince || null,
      gstNumber,
      panNumber,
      internalNotes,
      pocDetails: formattedPocDetails,
      serviceDetails: formattedServiceDetails,
    };

    if (id) {
      const [updated] = await Client.update(clientData, {
        where: { id, app_id: appId },
      });
      if (!updated) {
        return res.status(404).json({
          success: false,
          message: "Client not found or unauthorized",
        });
      }
    } else {
      // createdBy is set only on create, so editing never moves a client to another user
      await Client.create({ ...clientData, createdBy: username });
    }

    return res.status(200).json({
      success: true,
      message: id
        ? "Client updated successfully"
        : "Client created successfully",
    });
  } catch (error) {
    console.error("Error saving/updating client:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Get all clients with pagination and filtering
export const getAllClients = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }

    let {
      page = 1,
      limit = 50,
      state,
      city,
      client_name,
      client_status,
      priority,
      client_type,
      mobile,
      email,
    } = req.query;

    page = Math.max(1, Number(page) || 1);
    limit = Math.max(10, Number(limit) || 50);
    const offset = (page - 1) * limit;

    // Base filter for all users
    let baseCondition = { app_id: appId };
    if (state) baseCondition.state = state;
    if (city) baseCondition.city = city;
    if (client_name)
      baseCondition.clientName = { [Op.like]: `%${client_name}%` };
    if (client_status) baseCondition.clientStatus = client_status;
    if (priority) baseCondition.priority = priority;
    if (client_type) baseCondition.clientType = client_type;
    if (mobile) baseCondition.phoneNumber = { [Op.like]: `%${mobile}%` };
    if (email) baseCondition.email = { [Op.like]: `%${email}%` };

    const whereCondition = await withClientAccess(req, baseCondition);

    const { rows: clients, count: totalClients } = await Client.findAndCountAll(
      {
        where: whereCondition,
        order: [["createdAt", "DESC"]],
        limit,
        offset,
      }
    );

    return res.status(200).json({
      success: true,
      clients,
      totalClients,
      totalPages: Math.ceil(totalClients / limit),
      currentPage: page,
      isAdmin: await isAdminUser(req),  // add new line
    });
  } catch (error) {
    console.error("Error fetching clients:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Export Data
const cleanExportValue = (value) => {
  if (value === null || value === undefined) return "";
  const text = String(value).trim();
  return text.toLowerCase() === "null" || text.toLowerCase() === "undefined" ? "" : text;
};

const capitalizeExportValue = (value) => {
  const text = cleanExportValue(value);
  if (!text) return "";
  return text
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const parseExportJsonArray = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
};

const formatExportDate = (value, format = "DD-MM-YYYY") => {
  if (!value) return "";
  const date = moment(value);
  return date.isValid() ? date.format(format) : "";
};

const IMPORT_CHUNK = 500;
const REPORT_LIMIT = 200;

export const importClients = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Choose an Excel or CSV file" });
    }
    const dryRun = ["1", "true"].includes(String(req.body?.dryRun));

    // Duplicate rule is the same as saveOrUpdateClient: same name + phone number in this app
    const existing = await Client.findAll({
      where: { app_id: appId },
      attributes: ["clientName", "phoneNumber"],
      raw: true,
    });
    const existingKeys = new Set(existing.map((c) => clientKey(c.clientName, c.phoneNumber)));

    const { total, toCreate, duplicates, errors } = parseClientSheet(req.file.buffer, { existingKeys, username });

    let imported = 0;
    if (!dryRun) {
      for (let i = 0; i < toCreate.length; i += IMPORT_CHUNK) {
        const chunk = toCreate.slice(i, i + IMPORT_CHUNK).map((c) => ({ ...c, app_id: appId }));
        try {
          await Client.bulkCreate(chunk, { validate: true });
          imported += chunk.length;
        } catch {
          // One bad row must not block the rest: save this chunk row by row
          for (const row of chunk) {
            try {
              await Client.create(row);
              imported += 1;
            } catch (err) {
              errors.push({ row: null, name: row.clientName, phone: row.phoneNumber, reason: err.message });
            }
          }
        }
      }
    }

    const ready = dryRun ? toCreate.length : imported;
    return res.status(200).json({
      success: true,
      dryRun,
      message: dryRun
        ? `${ready} clients are ready to import`
        : `${imported} clients imported`,
      total,
      ready,
      duplicates: duplicates.length,
      errors: errors.length,
      duplicateRows: duplicates.slice(0, REPORT_LIMIT),
      errorRows: errors.slice(0, REPORT_LIMIT),
    });
  } catch (error) {
    if (error instanceof ImportFileError) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Error importing clients:", error);
    return res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};


export const exportClients = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).send("Unauthorized: Please log in");
    }

    const {
      state,
      city,
      client_name,
      client_status,
      priority,
      client_type,
      email,
    } = req.query;
    // UI button sends `mobile`; old unused exportClients() sends `phone_number`
    const mobile = req.query.mobile || req.query.phone_number;

    // Base filter (same as getAllClients)
    let baseCondition = { app_id: appId };
    if (state) baseCondition.state = state;
    if (city) baseCondition.city = city;
    if (client_name) baseCondition.clientName = { [Op.like]: `%${client_name}%` };
    if (client_status) baseCondition.clientStatus = client_status;
    if (priority) baseCondition.priority = priority;
    if (client_type) baseCondition.clientType = client_type;
    if (mobile) baseCondition.phoneNumber = { [Op.like]: `%${mobile}%` };
    if (email) baseCondition.email = { [Op.like]: `%${email}%` };

    const whereCondition = await withClientAccess(req, baseCondition);

    const clients = await Client.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      raw: true,
    });

    const headers = [
      "Client ID",
      "Reg. Date",
      "Client Name",
      "Type",
      "Category",
      "Status",
      "Priority",
      "Phone",
      "Secondary Phone",
      "Email",
      "Address 1",
      "Address 2",
      "State",
      "City",
      "Postal Code",
      "Country",
      "Source",
      "Preferred Contact",
      "Preferred Time",
      "Client Since",
      "GST Number",
      "PAN Number",
      "Requirements",
      "Internal Notes",
      "POC Details",
      "Service Details",
      "Created By",
      "Created At",
    ];

    const rows = clients.map((c) => {
      const pocText = parseExportJsonArray(c.pocDetails)
        .map((p) => {
          const name = cleanExportValue(p?.name);
          const designation = cleanExportValue(p?.designation);
          const contact = cleanExportValue(p?.contact);
          return [name + (designation ? ` (${designation})` : ""), contact]
            .filter(Boolean)
            .join(" - ");
        })
        .filter(Boolean)
        .join("; ");

      const serviceText = parseExportJsonArray(c.serviceDetails)
        .map((s) => {
          const service = cleanExportValue(s?.service);
          const serviceDate = formatExportDate(s?.serviceDate);
          return [service, serviceDate].filter(Boolean).join(" - ");
        })
        .filter(Boolean)
        .join("; ");

      return [
        c.id,
        formatExportDate(c.registrationDate),
        cleanExportValue(c.clientName),
        capitalizeExportValue(c.clientType),
        capitalizeExportValue(c.clientCategory),
        capitalizeExportValue(c.clientStatus),
        c.priority === "vip" ? "VIP" : capitalizeExportValue(c.priority),
        cleanExportValue(c.phoneNumber), // string, so Excel does not change it
        cleanExportValue(c.secondaryPhone),
        cleanExportValue(c.email),
        cleanExportValue(c.address1),
        cleanExportValue(c.address2),
        cleanExportValue(c.state), // state code (DB value)
        cleanExportValue(c.city),
        cleanExportValue(c.postalCode),
        cleanExportValue(c.country),
        capitalizeExportValue(c.clientSource),
        capitalizeExportValue(c.preferredContact),
        capitalizeExportValue(c.preferredTime),
        formatExportDate(c.clientSince),
        cleanExportValue(c.gstNumber),
        cleanExportValue(c.panNumber),
        cleanExportValue(c.clientRequirements),
        cleanExportValue(c.internalNotes),
        pocText,
        serviceText,
        cleanExportValue(c.createdBy),
        formatExportDate(c.createdAt, "DD-MM-YYYY hh:mm A"),
      ];
    });

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    worksheet["!cols"] = headers.map((header, index) => {
      const longest = rows.reduce(
        (max, row) => Math.max(max, String(row[index] ?? "").length),
        header.length
      );
      return { wch: Math.min(Math.max(longest + 2, 10), 50) };
    });

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Clients");

    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
    const fileName = `clients_${moment().format("YYYY-MM-DD_HH-mm")}.xlsx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    return res.send(buffer);
  } catch (error) {
    console.error("Error exporting clients:", error);
    return res.status(500).send("Error exporting clients: " + error.message);
  }
};

// Update client status
export const updateClientStatus = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { id } = req.params;
    const { clientStatus } = req.body;

    if (!clientStatus) {
      return res
        .status(400)
        .json({ success: false, message: "Client status is required" });
    }

    const [updated] = await Client.update(
      { clientStatus },
      { where: { id, app_id: appId } }
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Client not found or unauthorized" });
    }

    return res
      .status(200)
      .json({ success: true, message: "Client status updated successfully" });
  } catch (error) {
    console.error("Error updating client status:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Update client priority
export const updateClientPriority = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { id } = req.params;
    const { priority } = req.body;

    if (!priority) {
      return res
        .status(400)
        .json({ success: false, message: "Priority is required" });
    }

    const [updated] = await Client.update(
      { priority },
      { where: { id, app_id: appId } }
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Client not found or unauthorized" });
    }

    return res
      .status(200)
      .json({ success: true, message: "Client priority updated successfully" });
  } catch (error) {
    console.error("Error updating client priority:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Get client by ID
export const getClientById = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { id } = req.params;
    console.log(id);
    const client = await Client.findOne({
      where: { id, app_id: appId },
      include: [
        // Include any related models if needed
      ],
    });

    if (!client) {
      return res
        .status(404)
        .json({ success: false, message: "Client not found" });
    }

    return res.status(200).json({
      success: true,
      data: client,
    });
  } catch (error) {
    console.error("Error fetching client:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Check if client exists
export const checkClient = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }

    const { query } = req.body;

    if (!query) {
      return res.status(400).json({
        success: false,
        message: "Query is required",
      });
    }

    const client = await Client.findOne({
      where: {
        app_id: appId,
        [Op.or]: [
          { clientName: { [Op.like]: `%${query}%` } },
          { phoneNumber: query },
          { email: query },
        ],
      },
    });

    if (!client) {
      return res.json({
        exists: false,
      });
    }

    return res.json({
      exists: true,
      data: client,
    });
  } catch (error) {
    console.error("Error checking client:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Save client follow-up
export const saveClientFollowUp = async (req, res) => {
  try {
    console.log(req.body);
    const appId = req.user?.app_id;
    const username = req.user?.username;
    const empName = req.user?.name;

    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { client_id, nextFollowUpTime, remark } = req.body;

    if (!client_id || !nextFollowUpTime) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    const followUp = await ClientFollowUp.create({
      app_id: appId,
      client_id,
      nextFollowUpTime,
      remark,
      empName,
      username,
    });

    return res.status(200).json({
      success: true,
      message: "Follow-up saved successfully",
      data: followUp,
    });
  } catch (error) {
    console.error("Error saving client follow-up:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Get follow-ups by client ID
export const getClientFollowUps = async (req, res) => {
  console.log(req.body);
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { clientId } = req.params;
    if (!clientId) {
      return res
        .status(400)
        .json({ success: false, message: "Client ID is required" });
    }

    const followUps = await ClientFollowUp.findAll({
      where: { client_id: clientId, app_id: appId },
      order: [["nextFollowUpTime", "ASC"]],
    });

    return res.status(200).json({ success: true, data: followUps });
  } catch (error) {
    console.error("Error fetching client follow-ups:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Save client interaction
export const saveClientInteraction = async (req, res) => {
  console.log(req.body);
  const t = await sequelize.transaction();
  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;
    const empName = req.user?.name;

    if (!appId) {
      await t.rollback();
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }

    // Destructure required interaction fields from request body
    const {
      client_id,
      interaction_type,
      interaction_date,
      notes,
      outcome,
      leadGenerated,
    } = req.body;

    if (!client_id || !interaction_type || !interaction_date || !outcome) {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    let lead = null;
    // If a lead is generated, create a lead record first and then store its numeric id in ClientInteraction.lead_no
    if (leadGenerated === "Yes") {
      const {
        event_type,
        state,
        city,
        venue,
        event_date,
        requirement,
        people_count,
        lead_source,
        lead_status,
        priority,
        next_followup,
        additional_details,
      } = req.body;

      // Validate required lead fields
      if (
        !event_type ||
        !state ||
        !venue ||
        !event_date ||
        !lead_source ||
        !lead_status ||
        !priority ||
        !next_followup
      ) {
        await t.rollback();
        return res.status(400).json({
          success: false,
          message: "Missing required lead fields",
        });
      }

      // Create the lead record. For people_count, use 0 if no value is provided.
      lead = await Lead.create(
        {
          app_id: appId,
          client_id,
          event_type,
          state,
          city,
          venue,
          event_date,
          requirement,
          people_count: people_count ? people_count : null,
          lead_source,
          lead_status,
          priority,
          next_followup,
          additional_details,
          createdBy: username,
        },
        { transaction: t }
      );

      // Create LeadTeamAssignment for the lead creator
      await LeadTeamAssignment.create(
        {
          app_id: appId,
          lead_id: lead.id,
          team_member_username: username,
          team_member_name: empName,
          role: "Lead Created",
        },
        { transaction: t }
      );
    }

    // Create the client interaction record.
    // Save lead_no as the lead's numeric id if a lead was generated, otherwise null.
    const interaction = await ClientInteraction.create(
      {
        app_id: appId,
        client_id,
        interaction_type,
        interaction_date,
        notes,
        outcome,
        leadGenerated,
        lead_no: lead ? lead.id : null,
        username,
        empName,
      },
      { transaction: t }
    );

    await t.commit();
    return res.status(200).json({
      success: true,
      message: "Interaction logged successfully",
      data: { interaction, lead },
    });
  } catch (error) {
    await t.rollback();
    console.error("Error saving client interaction:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Get interactions by client ID
export const getClientInteractions = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { clientId } = req.params;
    if (!clientId) {
      return res
        .status(400)
        .json({ success: false, message: "Client ID is required" });
    }

    const interactions = await ClientInteraction.findAll({
      where: { client_id: clientId, app_id: appId },
      order: [["interaction_date", "DESC"]],
    });

    return res.status(200).json({ success: true, data: interactions });
  } catch (error) {
    console.error("Error fetching client interactions:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Save client service
export const saveClientService = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;
    const empName = req.user?.name;

    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const {
      client_id,
      service_type,
      service_date,
      service_details,
      budget,
      attendees,
      status,
    } = req.body;

    if (
      !client_id ||
      !service_type ||
      !service_date ||
      !service_details ||
      !budget ||
      !status
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    const service = await ClientService.create({
      app_id: appId,
      client_id,
      service_type,
      service_date,
      service_details,
      budget,
      attendees,
      status,
      username,
      empName,
    });

    return res.status(200).json({
      success: true,
      message: "Service saved successfully",
      data: service,
    });
  } catch (error) {
    console.error("Error saving client service:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Get services by client ID
export const getClientServices = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { clientId } = req.params;
    if (!clientId) {
      return res
        .status(400)
        .json({ success: false, message: "Client ID is required" });
    }

    const services = await ClientService.findAll({
      where: { client_id: clientId, app_id: appId },
      order: [["service_date", "ASC"]],
    });

    return res.status(200).json({ success: true, data: services });
  } catch (error) {
    console.error("Error fetching client services:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getAllTeamMembers = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }
    const employees = await Employee.findAll({
      where: { app_id: appId },
      attributes: ["username", "name"],
    });

    res.status(200).json(employees);
  } catch (error) {
    console.error("Error fetching employees:", error);
    res.status(500).json({ msg: "Internal server error" });
  }
};

// Assign team member to client
export const assignClientTeamMember = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { client_id, team_member_username, team_member_name, role } =
      req.body;

    if (!client_id || !team_member_username || !team_member_name || !role) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }

    const assignment = await ClientTeamAssignment.create({
      app_id: appId,
      client_id,
      team_member_username,
      team_member_name,
      role,
    });

    return res.status(200).json({
      success: true,
      message: "Team member assigned successfully",
      data: assignment,
    });
  } catch (error) {
    console.error("Error assigning team member:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Get team members assigned to client
export const getClientTeamAssignments = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { clientId } = req.params;
    if (!clientId) {
      return res
        .status(400)
        .json({ success: false, message: "Client ID is required" });
    }

    const assignments = await ClientTeamAssignment.findAll({
      where: { client_id: clientId, app_id: appId },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ success: true, data: assignments });
  } catch (error) {
    console.error("Error fetching client team assignments:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Upload client document
export const uploadClientDocument = async (req, res) => {
  console.log(req.body);
  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;
    const empName = req.user?.name;

    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { client_id, document_type, description } = req.body;
    const file_path = req.file
      ? path.basename(req.file.path)
      : null;

    if (!client_id || !document_type || !file_path) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    const document = await ClientDocument.create({
      app_id: appId,
      client_id,
      document_type,
      description,
      file_path,
      username,
      empName,
    });

    return res.status(200).json({
      success: true,
      message: "Document uploaded successfully",
      data: document,
    });
  } catch (error) {
    console.error("Error uploading client document:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Get client documents
export const getClientDocuments = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { clientId } = req.params;
    if (!clientId) {
      return res
        .status(400)
        .json({ success: false, message: "Client ID is required" });
    }

    const documents = await ClientDocument.findAll({
      where: { client_id: clientId, app_id: appId },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ success: true, data: documents });
  } catch (error) {
    console.error("Error fetching client documents:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const removeClientTeamMember = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { clientId, assignmentId } = req.params;

    if (!clientId || !assignmentId) {
      return res.status(400).json({
        success: false,
        message: "Client ID and Assignment ID are required",
      });
    }

    // Verify the assignment belongs to the client and app
    const assignment = await ClientTeamAssignment.findOne({
      where: {
        id: assignmentId,
        client_id: clientId,
        app_id: appId,
      },
    });

    if (!assignment) {
      return res
        .status(404)
        .json({ success: false, message: "Team assignment not found" });
    }

    // Delete the assignment
    await assignment.destroy();

    return res.status(200).json({
      success: true,
      message: "Team member removed successfully",
    });
  } catch (error) {
    console.error("Error removing team member:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// Delete a client permanently (administrator only)
export const deleteClient = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }
    if (!(await isAdminUser(req))) {
      return res.status(403).json({ success: false, message: "Only an administrator can delete a client." });
    }

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ success: false, message: "Invalid client ID." });
    }

    const client = await Client.findOne({ where: { id, app_id: appId } });
    if (!client) {
      return res.status(404).json({ success: false, message: "Client not found." });
    }

    // const leadCount = await Lead.count({ where: { client_id: id, app_id: appId } });
    // if (leadCount) {
    //   return res.status(409).json({
    //     success: false,
    //     message: `This client has ${leadCount} ${leadCount === 1 ? "lead" : "leads"} linked and cannot be deleted.`,
    //   });
    // }

    const documents = await ClientDocument.findAll({
      where: { client_id: id, app_id: appId },
      attributes: ["file_path"],
      raw: true,
    });

    await sequelize.transaction(async (transaction) => {
      const where = { client_id: id, app_id: appId };
      // Delete Linked lead Records
      await Lead.destroy({ where, transaction });

      // Delete client-related records
      await ClientFollowUp.destroy({ where, transaction });
      await ClientInteraction.destroy({ where, transaction });
      await ClientService.destroy({ where, transaction });
      await ClientTeamAssignment.destroy({ where, transaction });
      await ClientDocument.destroy({ where, transaction });
      // Keep WhatsApp campaign history
      await WaCampaignRecipient.update({ clientId: null }, { where: { clientId: id, app_id: appId }, transaction });

      // Finally delete client
      await client.destroy({ transaction });
    });

    // Best-effort cleanup of the uploaded files, after the database delete has succeeded
    for (const doc of documents) {
      fs.promises.unlink(path.join(MY_UPLOADS_DIR, path.basename(doc.file_path))).catch(() => { });
    }

    return res.status(200).json({ success: true, message: "Client deleted successfully." });
  } catch (error) {
    console.error("Error deleting client:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const updateClientFollowUpStatus = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { id } = req.params; // follow-up ID
    const { status } = req.body; // new status value

    if (!status) {
      return res
        .status(400)
        .json({ success: false, message: "Follow-up status is required" });
    }

    // Update the follow-up with the new status where follow-up id and app_id match
    const [updated] = await ClientFollowUp.update(
      { status },
      { where: { id, app_id: appId } }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Follow-up not found or unauthorized",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Follow-up status updated successfully",
    });
  } catch (error) {
    console.error("Error updating follow-up status:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

export const assignMarketingTeamMember = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }

    const { employee_id, emp_name, emp_username, category, states, cities } =
      req.body;

    // Validate required fields
    if (!employee_id || !emp_name || !emp_username || !category) {
      return res.status(400).json({
        success: false,
        message: "Employee ID, name, username, and category are required",
      });
    }

    // Check if employee already exists
    const existingEmployee = await MarketingTeam.findOne({
      where: { employee_id, app_id: appId },
    });

    if (existingEmployee) {
      return res.status(409).json({
        success: false,
        message: `Employee with ID ${employee_id} is already assigned to the marketing team.`,
      });
    }

    // Save assignment if employee doesn't exist
    const assignment = await MarketingTeam.create({
      app_id: appId,
      employee_id,
      emp_name,
      emp_username,
      category,
      states,
      cities,
    });

    return res.status(200).json({
      success: true,
      message: "Marketing team member assigned successfully",
      data: assignment,
    });
  } catch (error) {
    console.error("Error assigning marketing team member:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getMarketingTeamMembers = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }
    // Get all team members for the app in descending order of creation.
    const teamMembers = await MarketingTeam.findAll({
      where: { app_id: appId },
      order: [["createdAt", "DESC"]],
    });
    return res.status(200).json({
      success: true,
      data: teamMembers,
    });
  } catch (error) {
    console.error("Error fetching marketing team members:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getSpecialMarketingDetails = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Bad Request: Employee ID is required",
      });
    }
    // Fetch special details for the specified employee within the same app.
    const specialDetails = await MarketingTeam.findOne({
      where: { app_id: appId, id },
    });
    if (!specialDetails) {
      return res.status(404).json({
        success: false,
        message: "Employee assignment details not found",
      });
    }
    return res.status(200).json({
      success: true,
      data: specialDetails,
    });
  } catch (error) {
    console.error("Error fetching special marketing details:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const updateMarketingTeamMember = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }

    const { id } = req.params;
    const { emp_name, emp_username, category, states, cities } = req.body;

    // Validate required fields
    if (!id) {
      return res.status(400).json({
        success: false,
        message: " ID is required",
      });
    }

    const employee = await MarketingTeam.findOne({
      where: { id, app_id: appId },
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found in the marketing team",
      });
    }

    // Update employee details
    await employee.update({ emp_name, emp_username, category, states, cities });

    return res.status(200).json({
      success: true,
      message: "Marketing team member updated successfully",
      data: employee,
    });
  } catch (error) {
    console.error("Error updating marketing team member:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getTodayFollowupClients = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }

    let {
      page = 1,
      limit = 50,
      filter = "today",
      state,
      city,
      client_name,
      client_status,
      priority,
      client_type,
    } = req.query;
    page = Math.max(1, Number(page) || 1);
    limit = Math.max(10, Number(limit) || 50);
    const offset = (page - 1) * limit;

    // Determine date range based on filter type
    let startDate, endDate;
    const today = moment();
    switch (filter) {
      case "week":
        startDate = moment().startOf("week").toDate(); // Sunday
        endDate = moment().endOf("week").toDate(); // Saturday
        break;
      case "month":
        startDate = moment().startOf("month").toDate();
        endDate = moment().endOf("month").toDate();
        break;
      default:
        startDate = today.startOf("day").toDate();
        endDate = today.endOf("day").toDate();
        break;
    }

    // Only clients you created, matching the filters
    const clientWhere = { app_id: appId, createdBy: req.user.username };
    if (state) clientWhere.state = state;
    if (city) clientWhere.city = city;
    if (client_name) clientWhere.clientName = { [Op.like]: `%${client_name}%` };
    if (client_status) clientWhere.clientStatus = client_status;
    if (priority) clientWhere.priority = priority;
    if (client_type) clientWhere.clientType = client_type;

    const clients = await Client.findAll({ where: clientWhere });
    const clientMap = {};
    clients.forEach((client) => {
      clientMap[client.id] = client;
    });

    // Filter by client in the query itself, so pages and totals are correct
    const { rows: followups, count: totalFollowups } =
      await ClientFollowUp.findAndCountAll({
        where: {
          app_id: appId,
          client_id: { [Op.in]: clients.map((c) => c.id) },
          nextFollowUpTime: { [Op.between]: [startDate, endDate] },
        },
        order: [["nextFollowUpTime", "ASC"]],
        limit,
        offset,
      });

    const result = followups.map((followup) => ({
      ...followup.toJSON(),
      client: clientMap[followup.client_id],
    }));

    return res.status(200).json({
      success: true,
      data: result,
      totalFollowups,
      totalPages: Math.ceil(totalFollowups / limit),
      currentPage: page,
    });
  } catch (error) {
    console.error("Error fetching today's follow-up clients:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

const listId = process.env.AUDIENCE_LIST_ID;
const BATCH_TIMEOUT_MS = 120000;

export const sendbulkEmail = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const doneBy = req.user?.username;
    if (!appId || !doneBy) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Please log in' });
    }
    if (!listId) {
      return res.status(500).json({ success: false, message: 'AUDIENCE_LIST_ID is missing in .env' });
    }

    const { subject, content, clientIds, senderName } = req.body;
    if (!subject || !content || !Array.isArray(clientIds) || !clientIds.length) {
      return res.status(400).json({ success: false, message: 'subject, content, and clientIds[] are required' });
    }

    // 1) Fetch the selected clients (only ones this user may access)
    const clients = await Client.findAll({
      where: await withClientAccess(req, { app_id: appId, id: clientIds }),
      attributes: ['email'],
      raw: true,
    });
    const emails = [...new Set(clients.map(c => c.email?.trim().toLowerCase()).filter(Boolean))];
    if (!emails.length) {
      return res.status(400).json({ success: false, message: 'No email addresses found for those clients' });
    }

    // 2) Batch-upsert to Mailchimp
    const operations = emails.map(email => ({
      method: 'PUT',
      path: `/lists/${listId}/members/${md5(email)}`,
      body: JSON.stringify({ email_address: email, status_if_new: 'subscribed' })
    }));
    const batch = await mailchimp.batches.start({ operations });

    // 3) Poll batch status
    const deadline = Date.now() + BATCH_TIMEOUT_MS;
    let status;
    do {
      if (Date.now() > deadline) {
        return res.status(504).json({ success: false, error: 'Mailchimp batch timed out. Campaign was not sent.' });
      }
      await new Promise(r => setTimeout(r, 1000));
      const info = await mailchimp.batches.status(batch.id);
      status = info.status;
    } while (status !== 'finished');

    // Segment with only the selected emails; without it the whole audience receives the campaign
    const segment = await mailchimp.lists.createSegment(listId, {
      name: `CRM ${appId} ${new Date().toISOString()}`,
      static_segment: emails,
    });

    // 4) Get or default from name/email
    const listInfo = await mailchimp.lists.getList(listId);
    const fromName = senderName || listInfo.campaign_defaults.from_name;
    const replyTo = listInfo.campaign_defaults.from_email;

    // 5) Create campaign
    const campaign = await mailchimp.campaigns.create({
      type: 'regular',
      recipients: { list_id: listId, segment_opts: { saved_segment_id: segment.id } },
      settings: { subject_line: subject, preview_text: content.slice(0, 100), from_name: fromName, reply_to: replyTo }
    });

    // 6) Set content
    await mailchimp.campaigns.setContent(campaign.id, { html: content });

    // 7) Send immediately
    await mailchimp.campaigns.send(campaign.id);

    // 8) Save run details in DB
    await CampaignRun.create({
      app_id: appId,
      campaignId: campaign.id,
      batchId: batch.id,
      batchStatus: status,
      doneBy: doneBy
    });

    return res.json({ success: true, batchId: batch.id, campaignId: campaign.id, batchStatus: status });

  } catch (err) {
    console.error('sendbulkEmail error:', err);
    const detail = err.body?.detail || err.message;
    return res.status(500).json({ success: false, error: detail });
  }
};


export const getCampaignRuns = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ error: 'Unauthorized: Please log in' });
    }
    const runs = await CampaignRun.findAll({
      where: { app_id: appId },
      order: [['createdAt', 'DESC']]
    });
    res.json({ runs });
  } catch (err) {
    console.error('Error fetching campaign runs:', err);
    res.status(500).json({ error: 'Failed to load campaign runs.' });
  }
};



export const getAllReports = async (req, res) => {
  const { campaignId } = req.params;
  if (!campaignId) {
    return res.status(400).json({ error: 'campaignId param is required' });
  }

  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ error: 'Unauthorized: Please log in' });
    }
    const run = await CampaignRun.findOne({ where: { app_id: appId, campaignId } });
    if (!run) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    // 1) Summary
    const summary = await mailchimp.reports.getCampaignReport(campaignId);

    // 2) Recipients (“Sent To”)
    const sent = await mailchimp.reports.getCampaignRecipients(campaignId);
    const recipients = Array.isArray(sent.sent_to)
      ? sent.sent_to.map(r => r.email_address)
      : Array.isArray(sent.recipients)
        ? sent.recipients.map(r => r.email_address)
        : [];

    // 3) Opens
    const rawOpens = await mailchimp.reports.getCampaignOpenDetails(campaignId);
    const opensData = typeof rawOpens === 'string' ? JSON.parse(rawOpens) : rawOpens;
    const opens = Array.isArray(opensData.members)
      ? opensData.members.map(m => ({
        email: m.email_address,
        count: m.opens_count,
        details: m.opens
      }))
      : [];

    // 4) Clicks
    const rawClicks = await mailchimp.reports.getCampaignClickDetails(campaignId);
    const clicksData = typeof rawClicks === 'string' ? JSON.parse(rawClicks) : rawClicks;
    const clicksSummary = Array.isArray(clicksData.urls_clicked)
      ? clicksData.urls_clicked.map(u => ({ url: u.url, clicks: u.total_clicks }))
      : [];

    // 5) Bounces from email-activity
    const activityData = await mailchimp.reports.getEmailActivityForCampaign(campaignId, { count: 1000 });
    const emails = Array.isArray(activityData.emails) ? activityData.emails : [];
    const bounces = [];
    emails.forEach(rec => {
      (rec.activity || [])
        .filter(a => a.action === 'bounce')
        .forEach(b => bounces.push({ email: rec.email_address, detail: b.detail, time: b.timestamp }));
    });

    // 6) Hard bounces (cleaned list) – only if ?listId is provided; always the configured list
    let hardBounces = [];
    if (req.query.listId && listId) {
      const cleanedRes = await superagent
        .get(`https://${process.env.MAILCHIMP_SERVER}.api.mailchimp.com/3.0/lists/${listId}/members`)
        .query({ status: 'cleaned', count: 1000 })
        .auth('anystring', process.env.MAILCHIMP_API_KEY);

      hardBounces = Array.isArray(cleanedRes.body.members)
        ? cleanedRes.body.members.map(m => m.email_address)
        : [];
    }

    // 7) Unsubscribes
    const unsubData = await mailchimp.reports.getUnsubscribedListForCampaign(campaignId);
    const unsubscribed = Array.isArray(unsubData.unsubscribed)
      ? unsubData.unsubscribed.map(u => u.email_address)
      : [];

    return res.json({
      summary,
      recipients,
      opens,
      clicksSummary,
      bounces,
      hardBounces,
      unsubscribed
    });
  } catch (err) {
    console.error('Error fetching reports:', err);
    return res.status(500).json({
      error: 'Failed to fetch campaign reports',
      details: err.message
    });
  }
};


// =====================================================================
// ==================== WhatsApp Bulk (Authkey.io) =====================
// =====================================================================

// ---------- Client picker (same access rule as getAllClients) ----------
export const getWaClients = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Number(req.query.limit) || 100);
    const offset = (page - 1) * limit;
    const { q } = req.query;

    const filters = { app_id: appId };
    if (q) {
      filters[Op.and] = [
        {
          [Op.or]: [
            { clientName: { [Op.like]: `%${q}%` } },
            { phoneNumber: { [Op.like]: `%${q}%` } },
          ],
        },
      ];
    }
    const whereCondition = await withClientAccess(req, filters);

    const { rows: clients, count: total } = await Client.findAndCountAll({
      where: whereCondition,
      attributes: ["id", "clientName", "phoneNumber", "email"],
      order: [["id", "DESC"]],
      limit,
      offset,
    });

    return res.status(200).json({
      success: true,
      clients,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
    });
  } catch (error) {
    console.error("Error fetching WhatsApp clients:", error);
    return res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// ---------- Templates: list with filters + counts ----------
export const getWaTemplates = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { q, type, status, category } = req.query;
    const base = { app_id: appId };
    const where = { ...base };
    if (type) where.type = type;
    if (status) where.status = status;
    if (category) where.category = category;
    if (q) where[Op.or] = [{ name: { [Op.like]: `%${q}%` } }, { wid: { [Op.like]: `%${q}%` } }];

    const [templates, total, approved] = await Promise.all([
      WaTemplate.findAll({ where, order: [["updatedAt", "DESC"]] }),
      WaTemplate.count({ where: base }),
      WaTemplate.count({ where: { ...base, status: "Approved" } }),
    ]);

    return res.status(200).json({ success: true, total, approved, templates });
  } catch (error) {
    console.error("Error fetching WhatsApp templates:", error);
    return res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// ---------- Templates: sync from Authkey (keeps type, media, buttons, footer) ----------
export const syncWaTemplates = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }
    if (!isAuthkeyConfigured()) {
      return res.status(500).json({ success: false, message: "AUTHKEY_API_KEY is missing" });
    }

    const list = await fetchTemplates();
    let created = 0;
    let updated = 0;
    for (const t of list) {
      const row = await WaTemplate.findOne({ where: { app_id: appId, wid: t.wid } });
      if (row) {
        await row.update(t);
        updated++;
      } else {
        await WaTemplate.create({ ...t, app_id: appId, type: "text", buttons: [], createdBy: username });
        created++;
      }
    }

    return res.status(200).json({ success: true, total: list.length, created, updated });
  } catch (error) {
    console.error("Error syncing WhatsApp templates:", error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : "Internal server error",
      error: error.message,
    });
  }
};

// ---------- Templates: add manually ----------
export const saveWaTemplate = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const validationError = validateTemplate(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const wid = req.body.wid.trim();
    const exists = await WaTemplate.findOne({ where: { app_id: appId, wid } });
    if (exists) {
      return res.status(409).json({ success: false, message: "Template ID already exists" });
    }

    const template = await WaTemplate.create({ ...pickTemplate(req.body), wid, app_id: appId, createdBy: username });
    return res.status(201).json({ success: true, message: "Template saved", template });
  } catch (error) {
    console.error("Error saving WhatsApp template:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// ---------- Templates: view one ----------
export const getWaTemplateByWid = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const template = await WaTemplate.findOne({ where: { app_id: appId, wid: req.params.wid } });
    if (!template) {
      return res.status(404).json({ success: false, message: "Template not found" });
    }
    return res.status(200).json({ success: true, template });
  } catch (error) {
    console.error("Error fetching WhatsApp template:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// ---------- Templates: edit (type / header / media URL / buttons) ----------
export const updateWaTemplate = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const validationError = validateTemplate({ ...req.body, wid: req.params.wid });
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const row = await WaTemplate.findOne({ where: { app_id: appId, wid: req.params.wid } });
    if (!row) {
      return res.status(404).json({ success: false, message: "Template not found" });
    }

    const template = await row.update(pickTemplate(req.body));
    return res.status(200).json({ success: true, message: "Template updated", template });
  } catch (error) {
    console.error("Error updating WhatsApp template:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// ---------- Templates: delete from CRM only (stays in Authkey) ----------
export const deleteWaTemplate = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const row = await WaTemplate.findOne({ where: { app_id: appId, wid: req.params.wid } });
    if (!row) {
      return res.status(404).json({ success: false, message: "Template not found" });
    }

    await row.destroy();
    return res.status(200).json({ success: true, message: "Template removed" });
  } catch (error) {
    console.error("Error deleting WhatsApp template:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// ---------- Balance: fetch from Authkey ----------
export const getWaBalance = async (req, res) => {
  try {
    if (!isAuthkeyConfigured()) {
      return res.status(503).json({ success: false, message: "Authkey is not configured" });
    }
    const { balance, currency } = await fetchBalance();
    res.json({ success: true, balance, currency, costPerMessage: COST_PER_MESSAGE });
  } catch (err) {
    console.error("WA BALANCE ERROR:", err.message);
    res.status(err.status || 502).json({ success: false, message: "Could not fetch Authkey balance" });
  }
};

// ---------- Campaign: create + queue recipients (NOTHING is sent here) ----------
export const createWaCampaign = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { wid, clientIds, mobiles, headerUrl, variables = [], delayMs } = req.body ?? {};
    const useNumbers = Array.isArray(mobiles) && mobiles.length > 0;
    const list = useNumbers ? mobiles : clientIds;

    if (!wid) return res.status(400).json({ success: false, message: "Template is required" });
    if (!Array.isArray(list) || !list.length) {
      return res.status(400).json({ success: false, message: "Select clients or upload numbers" });
    }
    if (list.length > MAX_RECIPIENTS) {
      return res.status(400).json({ success: false, message: `Max ${MAX_RECIPIENTS} recipients` });
    }
    if (!Array.isArray(variables)) {
      return res.status(400).json({ success: false, message: "variables must be a list" });
    }
    // Gap between two messages; empty / missing = 0 (old batch behaviour)
    const delay = delayMs === undefined || delayMs === null || delayMs === "" ? 0 : Number(delayMs);
    if (!Number.isInteger(delay) || delay < 0 || delay > MAX_DELAY_MS) {
      return res.status(400).json({ success: false, message: `Delay must be a whole number from 0 to ${MAX_DELAY_MS} ms` });
    }

    const template = await WaTemplate.findOne({ where: { app_id: appId, wid, status: "Approved" } });
    if (!template) {
      return res.status(404).json({ success: false, message: "Approved template not found" });
    }

    const mediaUrl = template.type === "media" ? headerUrl || template.headerUrl : null;
    if (template.type === "media" && !String(mediaUrl).startsWith("https://")) {
      return res.status(400).json({ success: false, message: "Media URL (https) is required" });
    }

    const n = countVariables(template.body);
    for (let i = 0; i < n; i++) {
      if (!String(variables[i] ?? "").trim()) {
        return res.status(400).json({ success: false, message: `Fill all ${n} variable(s)` });
      }
    }

    const people = useNumbers
      ? mobiles.map((m) => ({ clientId: null, clientName: null, phone: String(m) }))
      : (
        await Client.findAll({
          where: await withClientAccess(req, { app_id: appId, id: clientIds }),
          attributes: ["id", "clientName", "phoneNumber"],
        })
      ).map((c) => ({ clientId: c.id, clientName: c.clientName, phone: c.phoneNumber }));

    if (!people.length) {
      return res.status(400).json({ success: false, message: "No recipients found" });
    }

    // Only valid, unique mobiles are sent (and billed); stop early when the Authkey wallet cannot cover them
    const billable = new Set(people.map((p) => toIndianMobile(p.phone)).filter(Boolean)).size;
    await assertBalance(billable);

    const result = await sequelize.transaction(async (transaction) => {
      const campaign = await WaCampaign.create(
        {
          app_id: appId,
          wid: template.wid,
          templateName: template.name,
          type: template.type,
          headerUrl: mediaUrl,
          delayMs: delay,
          total: people.length,
          createdBy: username,
        },
        { transaction }
      );

      const seen = new Set();
      const rows = people.map((p) => {
        const mobile = toIndianMobile(p.phone);
        const base = {
          app_id: appId,
          campaignId: campaign.id,
          clientId: p.clientId,
          clientName: p.clientName,
          mobile: mobile ?? p.phone?.slice(0, 40),
        };
        if (!mobile) return { ...base, status: "skipped", error: "Invalid / missing mobile" };
        if (seen.has(mobile)) return { ...base, status: "skipped", error: "Duplicate mobile" };
        seen.add(mobile);

        const bodyValues = {};
        for (let i = 0; i < n; i++) {
          bodyValues[i + 1] = String(variables[i]).replaceAll("{name}", p.clientName || "Customer");
        }
        return { ...base, status: "queued", bodyValues };
      });

      await WaCampaignRecipient.bulkCreate(rows, { transaction });
      const queued = rows.filter((x) => x.status === "queued").length;
      if (!queued) await campaign.update({ status: "completed" }, { transaction });

      return { campaignId: campaign.id, total: rows.length, queued, skipped: rows.length - queued };
    });

    return res.status(200).json({ success: true, message: "Campaign created", ...result });
  } catch (error) {
    if (error.status === 402) {
      return res.status(402).json({ success: false, message: error.message });
    }
    console.error("Error creating WhatsApp campaign:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// ---------- Campaign: list with status counts ----------
export const getWaCampaigns = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const [campaigns, grouped] = await Promise.all([
      WaCampaign.findAll({ where: { app_id: appId }, order: [["id", "DESC"]], raw: true }),
      WaCampaignRecipient.findAll({
        where: { app_id: appId },
        attributes: ["campaignId", "status", [fn("COUNT", col("id")), "count"]],
        group: ["campaignId", "status"],
        raw: true,
      }),
    ]);

    const counts = {};
    for (const g of grouped) (counts[g.campaignId] ??= {})[g.status] = Number(g.count);

    return res.status(200).json({
      success: true,
      campaigns: campaigns.map((c) => ({ ...c, counts: counts[c.id] ?? {} })),
    });
  } catch (error) {
    console.error("Error fetching WhatsApp campaigns:", error);
    return res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// ---------- Campaign: send next batch (called every 3s by the Campaign List page) ----------
// delayMs = 0: up to BATCH_SIZE numbers in one Authkey call. delayMs > 0: one number per call to Authkey, delayMs apart.
export const processWaCampaign = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }
    if (!isAuthkeyConfigured()) {
      return res.status(500).json({ success: false, message: "AUTHKEY_API_KEY is missing" });
    }

    const campaign = await WaCampaign.findOne({ where: { app_id: appId, id: req.params.id } });
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found" });
    }
    if (campaign.status === "completed") {
      return res.status(200).json({ success: true, done: true, sent: 0, failed: 0 });
    }
    const campaignId = campaign.id;

    // Rows stuck in "sending" (server crashed): outcome unknown, so never resend automatically
    await WaCampaignRecipient.update(
      { status: "failed", error: "Interrupted: delivery unknown" },
      {
        where: {
          campaignId,
          status: "sending",
          updatedAt: { [Op.lt]: new Date(Date.now() - 5 * 60000) },
        },
      }
    );

    // Atomic claim: two tabs can never take the same rows. Returns null when nothing is left.
    const sendNext = async (limit) => {
      const claimToken = randomUUID();
      await WaCampaignRecipient.update(
        { status: "sending", claimToken },
        { where: { campaignId, status: "queued" }, limit }
      );
      const batch = await WaCampaignRecipient.findAll({ where: { claimToken } });
      if (!batch.length) return null;

      const out = await sendBatch({
        wid: campaign.wid,
        type: campaign.type,
        headerUrl: campaign.headerUrl,
        recipients: batch,
      }).catch((e) => ({ ok: false, status: 0, data: String(e) }));

      console.log(`WA campaign ${campaignId}:`, out.status, out.data);

      // Authkey can answer HTTP 200 and still reject the batch in the body
      const accepted = out.ok && out.data?.status !== false;

      await WaCampaignRecipient.update(
        accepted
          ? { status: "sent", sentAt: new Date(), error: null }
          : { status: "failed", error: `Authkey ${out.status}: ${JSON.stringify(out.data)}`.slice(0, 500) },
        { where: { claimToken } }
      );
      return { count: batch.length, accepted };
    };

    let sent = 0;
    let failed = 0;
    const gap = Number(campaign.delayMs) || 0;
    if (!gap) {
      // No delay: one bulk call of up to BATCH_SIZE numbers (old behaviour)
      const result = await sendNext(BATCH_SIZE);
      if (result?.accepted) sent = result.count;
      else if (result) failed = result.count;
    } else {
      // Delay set: one message at a time, `gap` ms apart, for at most PACED_BUDGET_MS per call.
      // The first wait also covers the gap after the previous call's last message
      // (+1 s because DATETIME keeps whole seconds only).
      // const last = await WaCampaignRecipient.max("updatedAt", {
      //   where: { campaignId, status: { [Op.in]: ["sent", "delivered", "read", "failed"] } },
      // });

      const last = await WaCampaignRecipient.max("sentAt", {
        where: { campaignId, sentAt: { [Op.ne]: null } },
      });
      const started = Date.now();
      let wait = last ? Math.max(0, gap + 1000 - (started - new Date(last).getTime())) : 0;
      while (Date.now() - started + wait <= PACED_BUDGET_MS) {
        if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
        const result = await sendNext(1);
        if (!result) break;
        if (result.accepted) sent += 1;
        else failed += 1;
        wait = gap;
      }
    }

    const left = await WaCampaignRecipient.count({
      where: { campaignId, status: { [Op.in]: ["queued", "sending"] } },
    });
    if (!left) await campaign.update({ status: "completed" });

    return res.status(200).json({ success: true, done: !left, sent, failed });
  } catch (error) {
    console.error("Error processing WhatsApp campaign:", error);
    return res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// ---------- Campaign: recipients (progress table / export) ----------
export const getWaCampaignRecipients = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const recipients = await WaCampaignRecipient.findAll({
      where: { app_id: appId, campaignId: req.params.id },
      attributes: ["id", "clientName", "mobile", "status", "error", "sentAt", "updatedAt"],
      order: [["id", "ASC"]],
    });

    return res.status(200).json({ success: true, recipients });
  } catch (error) {
    console.error("Error fetching WhatsApp campaign recipients:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

export const importWaReport = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Choose the Authkey report file" });
    }

    const campaign = await WaCampaign.findOne({ where: { app_id: appId, id: req.params.id } });
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found" });
    }

    const reportRows = parseAuthkeyReport(req.file.buffer);
    const recipients = await WaCampaignRecipient.findAll({
      where: {
        app_id: appId,
        campaignId: campaign.id,
        [Op.or]: [
          { status: { [Op.in]: ["sent", "delivered", "read"] } },
          { status: "failed", error: { [Op.in]: [GENERIC_FAIL, "Delivery failed"] } }, // failed without a real reason
        ],
      },
      attributes: ["id", "mobile", "status", "error", "sentAt"],
      raw: true,
    });

    const { plan, notInReport } = planUpdates(recipients, reportRows);
    const done = { delivered: 0, read: 0, failed: 0, reasonFilled: 0 };
    for (const { id, change } of plan) {
      await WaCampaignRecipient.update(change, { where: { id, app_id: appId } });
      done[change.status ?? "reasonFilled"] += 1; // no status in `change` = only the failure reason was filled in
    }

    return res.status(200).json({
      success: true,
      message: plan.length
        ? `${plan.length} message(s) updated: ${done.delivered} delivered, ${done.read} read, ${done.failed} failed, ${done.reasonFilled} failure reason(s) added. ${notInReport} not found in the report.`
        : `No changes. ${notInReport} message(s) not found in the report.`,
      updated: plan.length,
      ...done,
      notInReport,
    });
  } catch (error) {
    if (error instanceof ReportFileError) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Error importing WhatsApp report:", error);
    return res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};
