import { Op } from "sequelize";
import path from "path";
import { sequelize } from "../db.js";
import * as XLSX from "xlsx";
import moment from "moment";
import { SalesTeam, Lead, LeadAddress, LeadFollowUp, LeadInteraction, LeadTeamAssignment, LeadQuotation } from "../models/SalesSchema.js";
import { Client } from "../models/MarketingSchema.js";

// SalesTeam.states is a JSON column; MariaDB returns it as a string (same fix as MarketingCtrl)
const toStateList = (value) => {
  let states = value;
  if (typeof states === "string") {
    try { states = JSON.parse(states); } catch { /* single state code */ }
  }
  return [states].flat().filter(Boolean);
};

export const assignSalesTeamMember = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }

    const { employee_id, emp_name, emp_username, category, states, cities } = req.body;

    // Validate required fields
    if (!employee_id || !emp_name || !emp_username || !category) {
      return res.status(400).json({
        success: false,
        message: "Employee ID, name, username, and category are required",
      });
    }

    // Check if employee already exists
    const existingEmployee = await SalesTeam.findOne({
      where: { employee_id, app_id: appId },
    });

    if (existingEmployee) {
      return res.status(409).json({
        success: false,
        message: `Employee with ID ${employee_id} is already assigned to the Sales Team.`,
      });
    }

    // Save assignment if employee doesn't exist
    const assignment = await SalesTeam.create({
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
      message: "Sales Team member assigned successfully",
      data: assignment,
    });
  } catch (error) {
    console.error("Error assigning Sales Team member:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getSalesTeamMembers = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please log in",
      });
    }
    // Get all team members for the app in descending order of creation.
    const teamMembers = await SalesTeam.findAll({
      where: { app_id: appId },
      order: [["createdAt", "DESC"]],
    });
    return res.status(200).json({
      success: true,
      data: teamMembers,
    });
  } catch (error) {
    console.error("Error fetching Sales Team members:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getSpecialSalesDetails = async (req, res) => {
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
    const specialDetails = await SalesTeam.findOne({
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

export const updateSalesTeamMember = async (req, res) => {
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

    const employee = await SalesTeam.findOne({
      where: { id, app_id: appId },
    });

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found in the Sales Team",
      });
    }

    // Update employee details
    await employee.update({ emp_name, emp_username, category, states, cities });

    return res.status(200).json({
      success: true,
      message: "Sales Team member updated successfully",
      data: employee,
    });
  } catch (error) {
    console.error("Error updating Sales Team member:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};


// export const getAllLeads = async (req, res) => {
//   try {
//     const appId = req.user?.app_id;
//     if (!appId) {
//       return res
//         .status(401)
//         .json({ success: false, message: "Unauthorized: Please log in" });
//     }

//     // Get filters and pagination params from query
//     let {
//       page = 1,
//       limit = 50,
//       state,
//       city,
//       event_type,
//       lead_status,
//       priority,
//       client_id,
//     } = req.query;
//     page = Math.max(1, Number(page) || 1);
//     limit = Math.max(10, Number(limit) || 50); // Minimum 10 records per page
//     const offset = (page - 1) * limit;

//     const employeeState = await SalesTeam.findOne({
//       where: { employee_id: req.user?.id },
//       attributes: ["states"],
//     });

//     const employeeStates = toStateList(employeeState?.states);

//     // Build filter conditions
//     let whereCondition = { app_id: appId };
//     if (state) whereCondition.state = state;
//     else
//       whereCondition.state = {
//         [Op.or]: [{ [Op.in]: employeeStates }, { [Op.is]: null }],
//       };
//     if (city) whereCondition.city = city;
//     if (event_type) whereCondition.event_type = event_type;
//     if (lead_status) whereCondition.lead_status = lead_status;
//     if (priority) whereCondition.priority = priority;
//     if (client_id) whereCondition.client_id = client_id;

//     // Fetch paginated leads
//     const { rows: leads, count: totalLeads } = await Lead.findAndCountAll({
//       where: whereCondition,
//       order: [["createdAt", "DESC"]],
//       limit,
//       offset,
//     });

//     return res.status(200).json({
//       success: true,
//       leads,
//       totalLeads,
//       totalPages: Math.ceil(totalLeads / limit),
//       currentPage: page,
//     });
//   } catch (error) {
//     console.error("Error fetching leads:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Internal server error",
//       error: error.message,
//     });
//   }
// };


export const getAllLeads = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    // Get filters and pagination params from query
    let {
      page = 1,
      limit = 50,
      state,
      city,
      event_type,
      lead_status,
      priority,
      client_id,
    } = req.query;
    page = Math.max(1, Number(page) || 1);
    limit = Math.max(10, Number(limit) || 50); // Minimum 10 records per page
    const offset = (page - 1) * limit;

    const employeeState = await SalesTeam.findOne({
      where: { employee_id: req.user?.id },
      attributes: ["states"],
    });

    const employeeStates = toStateList(employeeState?.states);

    // Build filter conditions
    let whereCondition = { app_id: appId };
    if (state) whereCondition.state = state;
    else
      whereCondition.state = {
        [Op.or]: [{ [Op.in]: employeeStates }, { [Op.is]: null }],
      };
    if (city) whereCondition.city = city;
    if (event_type) whereCondition.event_type = event_type;
    if (lead_status) whereCondition.lead_status = lead_status;
    if (priority) whereCondition.priority = priority;
    if (client_id) whereCondition.client_id = client_id;

    // Fetch paginated leads
    const { rows: leads, count: totalLeads } = await Lead.findAndCountAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });

    // Client name and contact for the leads on this page (one query)
    const clientIds = [...new Set(leads.map((l) => l.client_id).filter(Boolean))];
    const clients = clientIds.length
      ? await Client.findAll({
        where: { app_id: appId, id: { [Op.in]: clientIds } },
        attributes: ["id", "clientName", "phoneNumber"],
        raw: true,
      })
      : [];
    const clientMap = new Map(clients.map((c) => [Number(c.id), c]));

    const leadsWithClient = leads.map((lead) => {
      const client = clientMap.get(Number(lead.client_id));
      return {
        ...lead.toJSON(),
        client_name: client?.clientName ?? null,
        client_contact: client?.phoneNumber ?? null,
      };
    });

    return res.status(200).json({
      success: true,
      leads: leadsWithClient,
      totalLeads,
      totalPages: Math.ceil(totalLeads / limit),
      currentPage: page,
    });
  } catch (error) {
    console.error("Error fetching leads:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

const LEAD_STATUS_LABELS = {
  new: "New",
  in_progress: "In Progress",
  follow_up: "Follow-Up",
  closed_won: "Closed Won",
  closed_lost: "Closed Lost",
};

const cleanLeadExportValue = (value) => {
  if (value === null || value === undefined) return "";
  const text = String(value).trim();
  return ["null", "undefined"].includes(text.toLowerCase()) ? "" : text;
};

const capitalizeLeadExportValue = (value) => {
  const text = cleanLeadExportValue(value);
  if (!text) return "";
  return text
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const formatLeadExportDate = (value, format = "DD-MM-YYYY") => {
  if (!value) return "";
  const date = moment(value);
  return date.isValid() ? date.format(format) : "";
};

// GET /sales/export-leads — same filters + same access rule as getAllLeads, no pagination
export const exportLeads = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).send("Unauthorized: Please log in");
    }

    const { state, city, event_type, lead_status, priority, client_id } = req.query;

    // Access rule (same as getAllLeads)
    const employeeState = await SalesTeam.findOne({
      where: { employee_id: req.user?.id },
      attributes: ["states"],
    });

    const employeeStates = toStateList(employeeState?.states);

    let whereCondition = { app_id: appId };
    if (state) whereCondition.state = state;
    else
      whereCondition.state = {
        [Op.or]: [{ [Op.in]: employeeStates }, { [Op.is]: null }],
      };
    if (city) whereCondition.city = city;
    // UI filter "contains" search karta hai, isliye yahan bhi LIKE
    if (event_type) whereCondition.event_type = { [Op.like]: `%${event_type}%` };
    if (lead_status) whereCondition.lead_status = lead_status;
    if (priority) whereCondition.priority = priority;
    if (client_id) whereCondition.client_id = client_id;

    const leads = await Lead.findAll({
      where: whereCondition,
      order: [["createdAt", "DESC"]],
      raw: true,
    });

    // Client name + phone (separate query, no association needed)
    const clientIds = [...new Set(leads.map((l) => l.client_id).filter(Boolean))];
    const clients = clientIds.length
      ? await Client.findAll({
        where: { id: { [Op.in]: clientIds }, app_id: appId },
        attributes: ["id", "clientName", "phoneNumber", "email"],
        raw: true,
      })
      : [];
    const clientMap = {};
    clients.forEach((c) => (clientMap[c.id] = c));

    const headers = [
      "Lead ID",
      "Client ID",
      "Client Name",
      "Client Phone",
      "Client Email",
      "Event Type",
      "State",
      "City",
      "Venue",
      "Event Date",
      "People Count",
      "Lead Source",
      "Lead Status",
      "Priority",
      "Requirement",
      "Additional Details",
      "Last Follow-Up",
      "Next Follow-Up",
      "Created By",
      "Created At",
    ];

    const rows = leads.map((l) => {
      const client = clientMap[l.client_id] || {};
      return [
        l.id,
        l.client_id ?? "",
        cleanLeadExportValue(client.clientName),
        cleanLeadExportValue(client.phoneNumber), // string, Excel will not change it
        cleanLeadExportValue(client.email),
        capitalizeLeadExportValue(l.event_type),
        cleanLeadExportValue(l.state), // state code (DB value)
        cleanLeadExportValue(l.city),
        cleanLeadExportValue(l.venue),
        formatLeadExportDate(l.event_date),
        l.people_count ?? "",
        capitalizeLeadExportValue(l.lead_source),
        LEAD_STATUS_LABELS[l.lead_status] || capitalizeLeadExportValue(l.lead_status),
        capitalizeLeadExportValue(l.priority),
        cleanLeadExportValue(l.requirement),
        cleanLeadExportValue(l.additional_details),
        formatLeadExportDate(l.last_followup, "DD-MM-YYYY hh:mm A"),
        formatLeadExportDate(l.next_followup, "DD-MM-YYYY hh:mm A"),
        cleanLeadExportValue(l.createdBy),
        formatLeadExportDate(l.createdAt, "DD-MM-YYYY hh:mm A"),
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
    XLSX.utils.book_append_sheet(workbook, worksheet, "Leads");

    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
    const fileName = `leads_${moment().format("YYYY-MM-DD_HH-mm")}.xlsx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    return res.send(buffer);
  } catch (error) {
    console.error("Error exporting leads:", error);
    return res.status(500).send("Error exporting leads: " + error.message);
  }
};

// Update lead status
export const updateLeadStatus = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { id } = req.params;
    const { lead_status } = req.body;

    if (!lead_status) {
      return res
        .status(400)
        .json({ success: false, message: "Lead status is required" });
    }

    const [updated] = await Lead.update(
      { lead_status },
      { where: { id, app_id: appId } }
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Lead not found or unauthorized" });
    }

    return res
      .status(200)
      .json({ success: true, message: "Lead status updated successfully" });
  } catch (error) {
    console.error("Error updating lead status:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Update lead priority
export const updateLeadPriority = async (req, res) => {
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

    const [updated] = await Lead.update(
      { priority },
      { where: { id, app_id: appId } }
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Lead not found or unauthorized" });
    }

    return res
      .status(200)
      .json({ success: true, message: "Lead priority updated successfully" });
  } catch (error) {
    console.error("Error updating lead priority:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Get lead by ID
export const getLeadById = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { id } = req.params;
    console.log("Lead ID:", id);
    const lead = await Lead.findOne({
      where: { id, app_id: appId },
      include: [
        // Include any related models if needed
      ],
    });

    if (!lead) {
      return res
        .status(404)
        .json({ success: false, message: "Lead not found" });
    }

    return res.status(200).json({
      success: true,
      data: lead,
    });
  } catch (error) {
    console.error("Error fetching lead:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// ==================== Lead FollowUp Controllers ====================
export const saveLeadFollowUp = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;
    const empName = req.user?.name;

    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { lead_id, nextFollowUpTime, remark } = req.body;

    if (!lead_id || !nextFollowUpTime) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    // Create a new lead follow-up record
    const followUp = await LeadFollowUp.create({
      app_id: appId,
      lead_id,
      nextFollowUpTime,
      remark,
      empName,
      username,
    });

    // Update the `next_followup` field in the `Lead` table
    const lead = await Lead.update(
      { next_followup: nextFollowUpTime },
      { where: { id: lead_id } }
    );

    if (!lead[0]) {
      return res
        .status(404)
        .json({ success: false, message: "Lead not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Lead follow-up saved and next follow-up updated successfully",
      data: followUp,
    });
  } catch (error) {
    console.error("Error saving lead follow-up:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getLeadFollowUps = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { leadId } = req.params;
    if (!leadId) {
      return res
        .status(400)
        .json({ success: false, message: "Lead ID is required" });
    }

    const followUps = await LeadFollowUp.findAll({
      where: { lead_id: leadId, app_id: appId },
      order: [["nextFollowUpTime", "DESC"]],
    });

    return res.status(200).json({ success: true, data: followUps });
  } catch (error) {
    console.error("Error fetching lead follow-ups:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// ==================== Lead Interaction Controllers ====================
export const saveLeadInteraction = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;
    const empName = req.user?.name;

    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { lead_id, interaction_type, interaction_date, notes, outcome } =
      req.body;

    if (!lead_id || !interaction_type || !interaction_date || !outcome) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    // Create a new lead interaction record
    const interaction = await LeadInteraction.create({
      app_id: appId,
      lead_id,
      interaction_type,
      interaction_date,
      notes,
      outcome,
      username,
      empName,
    });

    // Update the `last_followup` field in the `Lead` table
    const lead = await Lead.update(
      { last_followup: interaction_date },
      { where: { id: lead_id } }
    );

    if (!lead[0]) {
      return res
        .status(404)
        .json({ success: false, message: "Lead not found" });
    }

    return res.status(200).json({
      success: true,
      message:
        "Interaction logged successfully and lead's last follow-up updated",
      data: interaction,
    });
  } catch (error) {
    console.error("Error saving lead interaction:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getLeadInteractions = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { leadId } = req.params;
    if (!leadId) {
      return res
        .status(400)
        .json({ success: false, message: "Lead ID is required" });
    }

    const interactions = await LeadInteraction.findAll({
      where: { lead_id: leadId, app_id: appId },
      order: [["interaction_date", "DESC"]],
    });

    return res.status(200).json({ success: true, data: interactions });
  } catch (error) {
    console.error("Error fetching lead interactions:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// ==================== Lead Team Assignment Controllers ====================
export const assignLeadTeamMember = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { lead_id, team_member_username, team_member_name, role } = req.body;

    if (!lead_id || !team_member_username || !team_member_name || !role) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const assignment = await LeadTeamAssignment.create({
      app_id: appId,
      lead_id,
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

export const getLeadTeamAssignments = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { leadId } = req.params;
    if (!leadId) {
      return res
        .status(400)
        .json({ success: false, message: "Lead ID is required" });
    }

    const assignments = await LeadTeamAssignment.findAll({
      where: { lead_id: leadId, app_id: appId },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ success: true, data: assignments });
  } catch (error) {
    console.error("Error fetching lead team assignments:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const removeLeadTeamMember = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { assignmentId, leadId } = req.params;

    const assignment = await LeadTeamAssignment.findOne({
      where: { id: assignmentId, lead_id: leadId, app_id: appId },
    });

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Team assignment not found",
      });
    }

    // Prevent removal if role is "Lead Created"
    if (assignment.role === "Lead Created") {
      return res.status(403).json({
        success: false,
        message: "Cannot remove the team member who created the lead",
      });
    }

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


export const saveLeadQuotation = async (req, res) => {
  console.log(req.body);
  const t = await sequelize.transaction(); // Start transaction

  try {
    const appId = req.user?.app_id;
    const username = req.user?.username;

    if (!appId) {
      await t.rollback();
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { lead_id, quotation_date, details, amount } = req.body;

    if (!lead_id || !quotation_date || !details || !amount) {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    const quotation = await LeadQuotation.create(
      {
        app_id: appId,
        lead_id,
        date: quotation_date,
        details,
        amount,
        status: "Not Accepted",
        sentBy: username,
      },
      { transaction: t }
    );

    await t.commit(); // Commit transaction

    return res.status(200).json({
      success: true,
      message: "Quotation saved successfully",
      data: quotation,
    });
  } catch (error) {
    await t.rollback(); // Rollback transaction on error
    console.error("Error saving quotation:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const getLeadQuotations = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { leadId } = req.params;
    if (!leadId) {
      return res
        .status(400)
        .json({ success: false, message: "Lead ID is required" });
    }

    const quotations = await LeadQuotation.findAll({
      where: { lead_id: leadId, app_id: appId },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ success: true, data: quotations });
  } catch (error) {
    console.error("Error fetching lead quotations:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const updateQuotationStatus = async (req, res) => {
  try {
    console.log(req.body);
    const { id } = req.params;
    const { status } = req.body;

    if (!["Accepted", "Not Accepted"].includes(status)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid status value" });
    }

    await LeadQuotation.update({ status }, { where: { id } });
    res.json({
      success: true,
      message: "Quotation status updated successfully",
    });
  } catch (error) {
    console.error("Error updating status:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to update status" });
  }
};

export const getClientLeads = async (req, res) => {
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

    const leads = await Lead.findAll({
      where: { client_id: clientId, app_id: appId },
      attributes: [
        "id",
        "event_type",
        "venue",
        "event_date",
        "lead_source",
        "lead_status",
        "priority",
        "next_followup",
        "createdBy",
        "createdAt",
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ success: true, data: leads });
  } catch (error) {
    console.error("Error fetching client leads:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

export const updateLeadFollowUpStatus = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res
        .status(401)
        .json({ success: false, message: "Unauthorized: Please log in" });
    }

    const { followUpId } = req.params; // follow-up ID from the route parameter
    const { status } = req.body; // new status value

    if (!status) {
      return res
        .status(400)
        .json({ success: false, message: "Follow-up status is required" });
    }

    // Update the follow-up record where the id and app_id match
    const [updated] = await LeadFollowUp.update(
      { status },
      { where: { id: followUpId, app_id: appId } }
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

export const getTodayFollowupLeads = async (req, res) => {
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
      source,
    } = req.query;

    page = Math.max(1, Number(page) || 1);
    limit = Math.max(10, Number(limit) || 50);
    const offset = (page - 1) * limit;

    // Set date range
    let startDate, endDate;
    const today = moment();
    switch (filter) {
      case "week":
        startDate = moment().startOf("week").toDate();
        endDate = moment().endOf("week").toDate();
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

    // Get lead followups in date range
    const { rows: followups, count: totalFollowups } = await LeadFollowUp.findAndCountAll({
      where: {
        app_id: appId,
        nextFollowUpTime: {
          [Op.between]: [startDate, endDate],
        },
      },
      order: [["nextFollowUpTime", "ASC"]],
      limit,
      offset,
    });

    const leadIds = followups.map(f => f.lead_id);

    // Lead filter
    let leadWhere = {
      app_id: appId,
      id: { [Op.in]: leadIds },
      createdBy: req.user.username,
    };
    if (priority) leadWhere.priority = priority;
    if (source) leadWhere.lead_source = source;

    const leads = await Lead.findAll({ where: leadWhere, raw: true });

    // Lead has no Sequelize association with Client, so fetch clients separately
    const clients = await Client.findAll({
      where: { id: { [Op.in]: leads.map(l => l.client_id) }, app_id: appId },
      raw: true,
    });
    const clientMap = Object.fromEntries(clients.map(c => [c.id, c]));

    // Map leads by ID
    const leadMap = {};
    leads.forEach(lead => {
      const client = clientMap[lead.client_id] || {};
      if (
        (!state || client.state == state) &&
        (!city || client.city == city) &&
        (!client_name || client.clientName?.toLowerCase().includes(client_name.toLowerCase())) &&
        (!client_status || client.clientStatus == client_status)
      ) {
        leadMap[lead.id] = { ...lead, client };
      }
    });

    // Merge with follow-ups
    const result = followups
      .filter(f => leadMap[f.lead_id])
      .map(followup => ({
        ...followup.toJSON(),
        lead: leadMap[followup.lead_id],
      }));

    return res.status(200).json({
      success: true,
      data: result,
      totalFollowups: result.length,
      totalPages: Math.ceil(totalFollowups / limit),
      currentPage: page,
    });

  } catch (error) {
    console.error("Error fetching today's lead follow-ups:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// ---------- Lead Entry (client + address + lead + team, ek hi transaction) ----------
// validate* functions: sab theek to "", warna pehla message
const CLIENT_ENUMS = {
  clientType: ["individual", "corporate", "key-account"],
  clientCategory: ["event", "tour", "both"],
  clientSource: ["website", "referral", "social-media", "walk-in", "exhibition", "existing-client", "other"],
  clientStatus: ["prospect", "active", "inactive", "blacklisted"],
  priority: ["vip", "high", "medium", "low"],
};
const LEAD_PRIORITY_VALUES = ["high", "medium", "low", "urgent"];
const ADDRESS_LIMITS = { venue: 255, address: 500, state: 5, city: 255, postalCode: 10, country: 60 };

const text = (value) => (value === undefined || value === null ? "" : String(value).trim());

const isDateOnly = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const tooLong = (fields, limits, label) => {
  const field = Object.keys(limits).find((key) => text(fields[key]).length > limits[key]);
  return field ? `${label}${field} can be at most ${limits[field]} characters` : "";
};

function validateLead(b) {
  const required = ["location", "event_type", "event_date", "next_followup", "lead_status", "leadpriority"];
  const missing = required.find((key) => !text(b[key]));
  if (missing) return `${missing} is required`;
  if (!isDateOnly(text(b.event_date))) return "event_date is not a valid date";
  if (Number.isNaN(Date.parse(b.next_followup))) return "next_followup is not a valid date and time";
  if (!Object.hasOwn(LEAD_STATUS_LABELS, b.lead_status)) return "lead_status is not valid";
  if (!LEAD_PRIORITY_VALUES.includes(b.leadpriority)) return "leadpriority is not valid";
  const people = text(b.people_count);
  if (people && (!/^\d+$/.test(people) || Number(people) > 2147483647)) return "people_count must be a whole number, 0 or more";
  if (text(b.remarks).length > 10000) return "remarks can be at most 10000 characters";
  const length = tooLong(b, { location: 255, locationState: 5, event_type: 255 }, "");
  if (length) return length;
  if (b.address !== undefined && b.address !== null) {
    if (typeof b.address !== "object" || Array.isArray(b.address)) return "address is not valid";
    return tooLong(b.address, ADDRESS_LIMITS, "address.");
  }
  return "";
}

function validateNewClient(b) {
  const missing = ["clientType", "clientName", "phoneNumber"].find((key) => !text(b[key]));
  if (missing) return `${missing} is required`;
  if (!/^[6-9]\d{9}$/.test(text(b.phoneNumber))) return "phoneNumber must be a 10 digit mobile number starting with 6-9";
  if (text(b.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(b.email))) return "email is not valid";
  const bad = Object.keys(CLIENT_ENUMS).find((key) => text(b[key]) && !CLIENT_ENUMS[key].includes(b[key]));
  if (bad) return `${bad} is not valid`;
  if (text(b.registrationDate) && !isDateOnly(text(b.registrationDate))) return "registrationDate is not a valid date";
  if (b.pocDetails && !Array.isArray(b.pocDetails)) return "pocDetails must be a list";
  return tooLong(b, { clientName: 255, email: 255 }, "");
}

// khali values hata do taaki model ke defaults lagein
const compact = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== null && value !== ""));

export const saveClientAndLead = async (req, res) => {
  const appId = req.user?.app_id;
  const username = req.user?.username;
  if (!appId) {
    return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
  }

  const body = req.body ?? {};
  const fail = (status, message) => res.status(status).json({ success: false, message });
  let t;
  try {
    // ---- likhne se pehle saari jaanch ----
    const invalid = validateLead(body);
    if (invalid) return fail(400, invalid);

    let clientId = null;
    if (body.id) {
      if (!/^\d+$/.test(String(body.id))) return fail(400, "id is not valid");
      const client = await Client.findOne({ where: { id: Number(body.id), app_id: appId }, attributes: ["id"] });
      if (!client) return fail(404, "Client not found");
      clientId = client.id;
    } else {
      const problem = validateNewClient(body);
      if (problem) return fail(400, problem);
      const same = await Client.findOne({
        where: { app_id: appId, clientName: text(body.clientName), phoneNumber: text(body.phoneNumber) },
        attributes: ["id"],
      });
      if (same) return fail(400, `A client with this name and phone already exists (#${same.id}). Search for it and add the lead to it.`);
    }

    const location = text(body.location);
    const locationState = text(body.locationState);
    const remarks = text(body.remarks);
    const address = Object.fromEntries(Object.keys(ADDRESS_LIMITS).map((key) => [key, text(body.address?.[key])]));
    const hasAddress = ["venue", "address", "state", "city", "postalCode"].some((key) => address[key]);

    t = await sequelize.transaction();

    if (!clientId) {
      const newClient = await Client.create(
        compact({
          app_id: appId,
          clientType: body.clientType,
          registrationDate: text(body.registrationDate),
          clientName: text(body.clientName),
          phoneNumber: text(body.phoneNumber),
          email: text(body.email),
          city: location,
          state: locationState,
          clientCategory: body.clientCategory,
          clientSource: body.clientSource,
          clientStatus: body.clientStatus,
          priority: body.priority,
          pocDetails: body.pocDetails?.length ? body.pocDetails : null,
          internalNotes: remarks,
          createdBy: username,
        }),
        { transaction: t }
      );
      clientId = newClient.id;
    }

    let addressId = null;
    if (hasAddress) {
      const row = await LeadAddress.create(compact({ app_id: appId, ...address, createdBy: username }), { transaction: t });
      addressId = row.id;
    }

    const newLead = await Lead.create(
      {
        app_id: appId,
        client_id: clientId,
        address_id: addressId,
        event_type: text(body.event_type),
        venue: address.venue || location,
        event_date: text(body.event_date),
        people_count: text(body.people_count) ? Number(body.people_count) : null,
        lead_status: body.lead_status,
        state: address.state || locationState || null,
        city: address.city || location,
        priority: body.leadpriority,
        next_followup: body.next_followup,
        additional_details: remarks || null,
        createdBy: username,
      },
      { transaction: t }
    );

    await LeadTeamAssignment.create(
      {
        app_id: appId,
        lead_id: newLead.id,
        team_member_username: username,
        team_member_name: req.user?.name || username,
        role: "Lead Created",
      },
      { transaction: t }
    );

    await t.commit();
    return res.status(200).json({
      success: true,
      message: "Client and Lead saved successfully",
      data: { client_id: clientId, lead_id: newLead.id },
    });
  } catch (error) {
    if (t && !t.finished) await t.rollback();
    console.error("Error saving client/lead:", error);
    return res.status(500).json({
      success: false,
      message: "Could not save the lead. Nothing was saved.",
      error: error.message,
    });
  }
};
