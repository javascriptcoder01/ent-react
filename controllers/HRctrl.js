import { Employee, EmployeeExtra } from "../models/HrSchema.js";
import { UserTokens } from "../models/EnT.js";
import path from "path";
import bcrypt from "bcryptjs";
import { Lead, LeadInteraction } from "../models/SalesSchema.js";
import { Op } from "sequelize";
import { ClientInteraction, Client } from "../models/MarketingSchema.js";


export const saveEmployeeData = async (req, res) => {
  console.log(req.body);
  // console.log(req.file);
  // console.log(req.user)
  const appId = req.user?.app_id; // Get app_id from session

  // Check if appId is available (allow 0 but reject null or undefined)
  if (appId === null || appId === undefined) {
    return res.status(400).send({ msg: "Please login" });
  }
  try {
    const {
      name,
      username,
      password,
      dob,
      gender,
      phoneNumber,
      email,
      address,
      dept,
      desg,
      doj,
      qualification,
      exp,
      shiftTimming,
      emerCont,
      emerContMobile,
    } = req.body;

    // Validate required fields
    if (!username || !password || !name || !phoneNumber) {
      return res.status(400).json({ message: "UserName, password, name, and phone number are required." });
    }

    const existingEmployee = await Employee.findOne({
      where: { username, app_id: appId },
    });
    if (existingEmployee) {
      return res.status(400).json({ message: "An employee with this UserName already exists." });
    }

    const empImage = req.file ? path.basename(req.file.path) : null;

    // Convert empty date values to null
    const formattedDob = dob && dob.trim() !== "" ? dob : null;
    const formattedDoj = doj && doj.trim() !== "" ? doj : null;

    // Hash password using bcrypt
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create new employee record
    const newEmployee = await Employee.create({
      app_id: appId,
      username,
      password: hashedPassword, // Save hashed password
      name,
      dob: formattedDob,
      gender,
      phoneNumber,
      email,
      address,
      dept,
      desg,
      doj: formattedDoj,
      qualification,
      exp,
      shiftTimming,
      emerCont,
      emerContMobile,
      empImage,
    });

    return res.status(201).json({
      message: "Employee data saved successfully",
      employee: newEmployee,
    });
  } catch (error) {
    console.error("Error saving employee data:", error);
    return res.status(500).json({ message: "Failed to save employee data" });
  }
};

export const updateEmployeeData = async (req, res) => {
  console.log(req.body);

  const appId = req.user?.app_id; // Get app_id from session

  if (appId === null || appId === undefined) {
    return res.status(400).send({ msg: "Please login" });
  }

  const empId = req.params.id; // Employee ID from URL

  try {
    const existingEmployee = await Employee.findOne({
      where: { id: empId, app_id: appId },
    });

    if (!existingEmployee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const {
      name,
      username,
      password,
      dob,
      gender,
      phoneNumber,
      email,
      address,
      dept,
      desg,
      doj,
      qualification,
      exp,
      shiftTimming,
      emerCont,
      emerContMobile,
    } = req.body;

    // Hash password only if it is provided and different
    let hashedPassword = existingEmployee.password;
    if (password && password !== existingEmployee.password) {
      const saltRounds = 10;
      hashedPassword = await bcrypt.hash(password, saltRounds);
    }

    // Convert empty date values to null
    const formattedDob = dob && dob.trim() !== "" ? dob : null;
    const formattedDoj = doj && doj.trim() !== "" ? doj : null;

    // Handle new image upload
    const empImage = req.file ? path.basename(req.file.path) : existingEmployee.empImage;

    // Update employee record
    await Employee.update(
      {
        username,
        password: hashedPassword,
        name,
        dob: formattedDob,
        gender,
        phoneNumber,
        email,
        address,
        dept,
        desg,
        doj: formattedDoj,
        qualification,
        exp,
        shiftTimming,
        emerCont,
        emerContMobile,
        empImage,
      },
      { where: { id: empId, app_id: appId } }
    );

    return res.status(200).json({ message: "Employee data updated successfully" });
  } catch (error) {
    console.error("Error updating employee data:", error);
    return res.status(500).json({ message: "Failed to update employee data" });
  }
};

export const getAllEmployees = async (req, res) => {
  try {
    const appId = req.user?.app_id; // Get app_id from logged-in user

    if (appId === undefined || appId === null) {
      return res.status(401).json({ message: "Unauthorized: Please log in" });
    }

    const employees = await Employee.findAll({
      where: { app_id: appId },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ employees });
  } catch (error) {
    console.error("Error fetching employees:", error);
    return res.status(500).json({ message: "Internal server error", error: error.message });
  }
};

export const getEmployeeDetails = async (req, res) => {
  try {
    const appId = req.user?.app_id; // Get app_id from logged-in user
    const empId = req.params.id; // Get employee ID from request parameters

    if (!appId) {
      return res.status(401).json({ message: "Unauthorized: Please log in" });
    }

    if (!empId) {
      return res.status(400).json({ message: "Employee ID is required" });
    }

    const employee = await Employee.findOne({
      where: { id: empId, app_id: appId },
    });

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    return res.status(200).json({ employee });
  } catch (error) {
    console.error("Error fetching employee details:", error);
    return res.status(500).json({ message: "Internal server error", error: error.message });
  }
};

// JSON columns can come back as strings on some MySQL/MariaDB setups
function toArray(value) {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getDateRange(start, end) {
  const today = new Date().toISOString().split('T')[0];
  return [start || today, end || today];
}

// Verify app_id and existence of employee, return username
async function verifyEmployee(appId, empId) {
  if (!appId) throw { status: 401, message: 'Unauthorized: Please log in' };
  const emp = await Employee.findOne({ where: { id: empId, app_id: appId } });
  if (!emp) throw { status: 404, message: 'Employee not found' };
  return emp.username;
}

// Attach clientName to Lead records
async function attachClientNamesToLeads(leads) {
  const clientIds = [...new Set(leads.map(l => l.client_id))];
  if (!clientIds.length) return leads.map(l => l.toJSON());

  const clients = await Client.findAll({ where: { id: clientIds }, attributes: ['id', 'clientName'] });
  const clientMap = clients.reduce((m, c) => { m[c.id] = c.clientName; return m; }, {});

  return leads.map(l => {
    const rec = l.toJSON();
    rec.clientName = clientMap[rec.client_id] || null;
    return rec;
  });
}

// Attach clientName to LeadInteraction via Lead -> client_id
async function attachClientNamesToLeadInteractions(interactions) {
  const leadIds = [...new Set(interactions.map(i => i.lead_id))];
  if (!leadIds.length) return interactions.map(i => i.toJSON());

  // Fetch related Leads to get client_id
  const leads = await Lead.findAll({ where: { id: leadIds }, attributes: ['id', 'client_id'] });
  const leadToClient = leads.reduce((m, ld) => { m[ld.id] = ld.client_id; return m; }, {});

  const clientIds = [...new Set(Object.values(leadToClient))];
  const clients = await Client.findAll({ where: { id: clientIds }, attributes: ['id', 'clientName'] });
  const clientMap = clients.reduce((m, c) => { m[c.id] = c.clientName; return m; }, {});

  return interactions.map(i => {
    const rec = i.toJSON();
    const clientId = leadToClient[rec.lead_id];
    rec.clientName = clientMap[clientId] || null;
    return rec;
  });
}

// Attach clientName to ClientInteraction records
async function attachClientNamesToClientInteractions(interactions) {
  const clientIds = [...new Set(interactions.map(i => i.client_id))];
  if (!clientIds.length) return interactions.map(i => i.toJSON());

  const clients = await Client.findAll({ where: { id: clientIds }, attributes: ['id', 'clientName'] });
  const clientMap = clients.reduce((m, c) => { m[c.id] = c.clientName; return m; }, {});

  return interactions.map(i => {
    const rec = i.toJSON();
    rec.clientName = clientMap[rec.client_id] || null;
    return rec;
  });
}

// Get generated leads for an employee
export const getEmployeeLeads = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const { empId } = req.params;
    const { start, end } = req.query;
    const username = await verifyEmployee(appId, empId);
    const [from, to] = getDateRange(start, end);

    let leads = await Lead.findAll({
      where: { createdBy: username, event_date: { [Op.between]: [from, to] } },
      order: [['event_date', 'DESC']]
    });

    leads = await attachClientNamesToLeads(leads);
    return res.status(200).json(leads);
  } catch (error) {
    console.error('Error fetching employee leads:', error);
    const status = error.status || 500;
    return res.status(status).json({ message: error.message || 'Internal server error' });
  }
};

// Get lead interactions for an employee
export const getEmployeeLeadInteractions = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const { empId } = req.params;
    const { start, end } = req.query;
    const username = await verifyEmployee(appId, empId);
    const [from, to] = getDateRange(start, end);

    let interactions = await LeadInteraction.findAll({
      where: { username, interaction_date: { [Op.between]: [from, to] } },
      order: [['interaction_date', 'DESC']]
    });

    interactions = await attachClientNamesToLeadInteractions(interactions);
    return res.status(200).json(interactions);
  } catch (error) {
    console.error('Error fetching lead interactions:', error);
    const status = error.status || 500;
    return res.status(status).json({ message: error.message || 'Internal server error' });
  }
};


export const getEmployeeClientInteractions = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const { empId } = req.params;
    const { start, end } = req.query;

    const username = await verifyEmployee(appId, empId);

    // build proper date‐range at full-day boundaries
    const [from, to] = buildDateRange(start, end);

    console.log(`Filtering interactions for ${username} between`, from, to);

    let interactions = await ClientInteraction.findAll({
      where: {
        username,
        interaction_date: { [Op.between]: [from, to] }
      },
      order: [['interaction_date', 'DESC']],
    });

    interactions = await attachClientNamesToClientInteractions(interactions);
    return res.status(200).json(interactions);

  } catch (error) {
    console.error('Error fetching client interactions:', error);
    const status = error.status || 500;
    return res.status(status).json({ message: error.message || 'Internal server error' });
  }
};

/**
 * Returns [from, to] Date objects set to cover the entire days for
 * start and end.  If start or end are missing, today is used.
 *
 * @param {string} start  — expected 'YYYY-MM-DD'
 * @param {string} end    — expected 'YYYY-MM-DD'
 * @returns {[Date, Date]}
 */
function buildDateRange(start, end) {
  // parse or default to today
  const fromDate = start ? new Date(start) : new Date();
  const toDate = end ? new Date(end) : new Date();

  // clamp fromDate to 00:00:00.000
  fromDate.setHours(0, 0, 0, 0);
  // clamp toDate to 23:59:59.999
  toDate.setHours(23, 59, 59, 999);

  return [fromDate, toDate];
}

export const getExtra = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    const empId = req.params.id;
    await verifyEmployee(appId, empId);

    const extra = await EmployeeExtra.findOne({ where: { emp_id: empId } });
    if (!extra) {
      return res.status(200).json({}); // no details yet
    }

    return res.status(200).json(extra);
  } catch (err) {
    console.error('Error fetching extra details:', err);
    const status = err.status || 500;
    return res.status(status).json({ message: err.message || 'Internal server error' });
  }
};

/**
 * POST /hr/emp-extra/:id
 * Creates or updates extra details for an employee
 */
export const saveOrUpdateExtra = async (req, res) => {
  console.log(req.body, req.files);
  try {
    const appId = req.user?.app_id;
    const empId = req.params.id;
    await verifyEmployee(appId, empId);

    // Destructure incoming fields
    const {
      esicNumber, esicRegDate,
      pfNumber, pfUAN, pfRegDate,
      basicSalary, hra, allowances, ctc,
      aadhar, pan, passport,
      highest_qualification, institution, passing_year,
      bankAccount, ifsc, bankName
    } = req.body;

    // Build payload with proper key mapping
    const payload = {
      emp_id: empId,
      esicNumber,
      esicRegDate: esicRegDate?.trim() || null,
      pfNumber,
      pfUAN,
      pfRegDate: pfRegDate?.trim() || null,
      basicSalary: basicSalary?.trim() || null,
      hra: hra?.trim() || null,
      allowances: allowances?.trim() || null,
      ctc: ctc?.trim() || null,
      aadhar,
      pan,
      passport,
      highestQualification: highest_qualification || null,
      institution: institution || null,
      passingYear: passing_year?.trim() ? parseInt(passing_year, 10) : null,
      bankAccount,
      ifsc,
      bankName,
    };

    // Find existing record (needed to keep previously uploaded documents)
    let extra = await EmployeeExtra.findOne({ where: { emp_id: empId } });

    // Handle multiple document uploads: keep the ones the user did not remove
    const uploaded = (req.files || []).map(file => path.basename(file.path));
    if (req.body.documentsManaged) {
      const stored = toArray(extra?.documents);
      const keep = [].concat(req.body.existing_documents || []).filter(name => stored.includes(name));
      const documents = [...keep, ...uploaded];
      payload.documents = documents.length ? documents : null;
    } else if (uploaded.length) {
      payload.documents = uploaded;
    }

    // Sanitize empty strings elsewhere
    Object.keys(payload).forEach(key => {
      if (payload[key] === '') payload[key] = null;
    });

    // Update existing record or create new
    let message;

    if (extra) {
      extra = await extra.update(payload);
      message = 'Extra details updated';
    } else {
      extra = await EmployeeExtra.create(payload);
      message = 'Extra details created';
    }

    return res.status(200).json({ message, extra });
  } catch (err) {
    console.error('Error saving extra details:', err);
    const status = err.status || 500;
    return res.status(status).json({ message: err.message || 'Internal server error' });
  }
};


// ================= Employee status (Active / Inactive) =================
// PUT /hr/update-employee-status/:id  { status: true | false }   (also accepts "Active" / "Inactive", 1 / 0)
// - Login already allows only active employees (EnTctrl.login), so an inactive employee cannot sign in again.
// - Making someone inactive also removes their saved sessions (usertokens), so the open session ends on the next page load.
// - Nobody can change their own status (no accidental lock-out), and only a master admin can change a master admin.
const STATUS_VALUES = { true: true, 1: true, active: true, false: false, 0: false, inactive: false };

export const updateEmployeeStatus = async (req, res) => {
  try {
    const appId = req.user?.app_id;
    if (!appId) {
      return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }

    const empId = Number(req.params.id);
    if (!Number.isInteger(empId) || empId < 1) {
      return res.status(400).json({ success: false, message: "Invalid employee id." });
    }

    const status = STATUS_VALUES[String(req.body?.status ?? "").trim().toLowerCase()];
    if (status === undefined) {
      return res.status(400).json({ success: false, message: "Status must be Active or Inactive." });
    }

    if (empId === Number(req.user.id)) {
      return res.status(400).json({ success: false, message: "You cannot change your own status." });
    }

    const employee = await Employee.findOne({ where: { id: empId, app_id: appId } });
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    if (Number(employee.master) === 1) {
      const me = await Employee.findOne({ where: { id: req.user.id, app_id: appId }, attributes: ["master"] });
      if (Number(me?.master) !== 1) {
        return res.status(403).json({ success: false, message: "Only a master admin can change the status of a master admin." });
      }
    }

    if (Boolean(employee.status) === status) {
      return res.status(200).json({ success: true, message: `${employee.name} is already ${status ? "active" : "inactive"}.`, employee: { id: employee.id, status } });
    }

    await Employee.update({ status }, { where: { id: empId, app_id: appId } });
    if (!status) await UserTokens.destroy({ where: { username: employee.username } }); // sign the employee out

    return res.status(200).json({
      success: true,
      message: status ? `${employee.name} is active again and can log in.` : `${employee.name} is now inactive and can no longer log in.`,
      employee: { id: employee.id, status },
    });
  } catch (error) {
    console.error("Error updating employee status:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
