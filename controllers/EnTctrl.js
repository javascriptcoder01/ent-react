import { Department, UserTokens, TransportType, VendorType, Company, Documents, UserPermissions } from "../models/EnT.js";
import { Employee } from "../models/HrSchema.js";
import { Op } from "sequelize";
import fs from "fs";
// const md5 = require("md5");
import jwt from "jsonwebtoken";
const JWT_SECRET = process.env.JWT_SECRET
import bcrypt from "bcryptjs";

import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Models that /getDataFromField may read (replaces the old dynamic require())
const LOOKUP_MODELS = { Department, VendorType, TransportType, Company };


export const login = async (req, res) => {
    const { username, password } = req.body;

    try {
        // 1. Verify user credentials
        const user = await Employee.findOne({
            where: { username, status: true }
        });

        if (!user) return res.status(404).json({ msg: "User not found" });

        // 2. Validate password
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ msg: "Invalid username or password" });
        }

        // 3. Check existing sessions
        const existingToken = await UserTokens.findOne({ where: { username } });
        if (existingToken) {
            return res.status(409).json({
                msg: "User is already logged in elsewhere",
                username
            });
        }

        // 4. Get user permissions
        const userPermissions = await UserPermissions.findOne({
            where: {
                app_id: user.app_id,
                emp_id: user.id.toString() // Convert to string if needed
            }
        });

        // 5. Generate JWT
        const token = jwt.sign(
            {
                id: user.id,
                app_id: user.app_id,
                username: user.username,
                name: user.name,
                user_image: user.empImage
            },
            JWT_SECRET
        );

        // 6. Set cookie
        res.cookie("token", token, {
            maxAge: 6 * 30 * 24 * 60 * 60 * 1000,
            httpOnly: true
        });

        // 7. Save token
        await UserTokens.create({ username, jwtToken: token });

        // 8. Send response with permissions
        res.status(200).json({
            msg: "Login successful",
            user: {
                id: user.id,
                username: user.username,
                app_id: user.app_id,
                name: user.name,
                user_image: user.empImage
            },
            permissions: userPermissions?.permissions || {}
        });

    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ msg: "Error during login" });
    }
};

export const logoutFromEverywhere = async (req, res) => {
    try {
        const { username } = req.body;

        const user = await Employee.findOne({
            where: {
                username: username || "",
                status: true,
            },
        });

        if (!user) return res.status(404).json({ msg: "User not found" });

        await UserTokens.destroy({
            where: { username: user.username },
        });

        res.status(200).json({ msg: "Logout successful" });
    } catch (error) {
        console.error("Error during logoutFromEverywhere:", error);
        res.status(500).json({ msg: "Failed to log out" });
    }
};

// Replaces the old server-side check on GET "/"
export const getSession = async (req, res) => {
    try {
        const session = await UserTokens.findOne({ where: { jwtToken: req.cookies.token } });
        if (!session) {
            res.clearCookie("token", { httpOnly: true });
            return res.status(401).json({ msg: "Session expired. Please login", code: "AUTH_REQUIRED" });
        }

        const { id, app_id, username, name, user_image } = req.user;
        const userPermissions = await UserPermissions.findOne({
            where: { app_id, emp_id: String(id) }
        });

        res.status(200).json({
            user: { id, app_id, username, name, user_image },
            permissions: userPermissions?.permissions || {}
        });
    } catch (error) {
        console.error("Session error:", error);
        res.status(500).json({ msg: "Error reading session" });
    }
};

export const logout = async (req, res) => {
    const token = req.cookies.token; // Get token from HttpOnly cookie

    if (!token) {
        return res.status(400).json({ msg: "No token provided" });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);

        console.log(`Decoded token:`, decoded);

        // Find and delete the token from the UserTokens table (if applicable)
        // Uncomment if you are storing tokens in the database

        await UserTokens.destroy({
            where: { username: decoded.username, jwtToken: token },
        });

        // Clear the token cookie
        // No "secure" flag here: browsers ignore Secure cookies sent over plain http
        res.clearCookie("token", { httpOnly: true });

        console.log(`Token cleared for user: ${decoded.username}`);
        return res.status(200).json({ msg: "Logout successful" });
    } catch (err) {
        console.error("Error during logout:", err);
        return res.status(401).json({ msg: "Failed to authenticate token" });
    }
};

export const addDepartment = async (req, res) => {
    console.log(req.body)
    const { dept } = req.body;
    const appId = req.user?.app_id; // Get app_id from session

    // Check if appId is available (allow 0 but reject null or undefined)
    if (appId === null || appId === undefined) {
        return res.status(400).send({ msg: "Please login" });
    }

    // Validate if specialty name is provided
    if (!dept) {
        return res.status(400).json({ message: "Department is required" });
    }

    try {
        // Check if the specialization already exists for the clinic
        const existingDepartment = await Department.findOne({
            where: { name: dept, app_id: appId },
        });

        if (existingDepartment) {
            return res
                .status(400)
                .json({ message: "Department already exists for this clinic" });
        }

        // Create new specialty if it doesn't exist
        const newDepartment = await Department.create({
            name: dept,
            app_id: appId,
        });
        res.status(200).json({
            message: "Department added successfully",
            dept: newDepartment,
        });
    } catch (error) {
        console.error("Error adding department:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const addVendorType = async (req, res) => {
    console.log(req.body);
    const { vendorType } = req.body;
    const appId = req.user?.app_id; // Get app_id from session

    // Check if appId is available (allow 0 but reject null or undefined)
    if (appId === null || appId === undefined) {
        return res.status(400).send({ msg: "Please login" });
    }

    // Validate if vendor type is provided
    if (!vendorType) {
        return res.status(400).json({ message: "Vendor type is required" });
    }

    try {
        // Check if the vendor type already exists for the app
        const existingVendorType = await VendorType.findOne({
            where: { name: vendorType, app_id: appId },
        });

        if (existingVendorType) {
            return res.status(400).json({
                message: "Vendor type already exists for this app",
            });
        }

        // Create new vendor type if it doesn't exist
        const newVendorType = await VendorType.create({
            name: vendorType,
            app_id: appId,
        });

        res.status(200).json({
            message: "Vendor type added successfully",
            vendorType: newVendorType,
        });
    } catch (error) {
        console.error("Error adding vendor type:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const addCompany = async (req, res) => {
    console.log(req.body);
    const { companyName, regNumber, mobile, email, gstNumber, address, state, city, zipCode, status, regDate } = req.body;
    const appId = req.user?.app_id; // Get app_id from session

    // Check if appId is available (allow 0 but reject null or undefined)
    if (appId === null || appId === undefined) {
        return res.status(400).send({ msg: "Please login" });
    }

    // Validate required fields
    if (!companyName || !regNumber || !mobile || !email || !address || !state || !zipCode || !regDate) {
        return res.status(400).json({ message: "All required fields must be provided" });
    }

    try {
        const { id } = req.body; // present when editing

        // Check if the company already exists for the app
        const existingCompany = await Company.findOne({
            where: { companyName, app_id: appId },
        });

        if (existingCompany && String(existingCompany.id) !== String(id)) {
            return res.status(400).json({ message: "Company already exists for this app" });
        }

        if (id) {
            const company = await Company.findOne({ where: { id, app_id: appId } });
            if (!company) {
                return res.status(404).json({ message: "Company not found" });
            }
            await company.update({
                companyName, regNumber, mobile, email, gstNumber, address,
                state, city, zipCode, status: status || company.status, regDate,
            });
            return res.status(200).json({ message: "Company updated successfully", company });
        }

        // Create new company if it doesn't exist
        const newCompany = await Company.create({
            app_id: appId,
            companyName,
            regNumber,
            mobile,
            email,
            gstNumber,
            address,
            state,
            city,
            zipCode,
            status: status || "Active",
            regDate,
        });

        res.status(200).json({
            message: "Company added successfully",
            company: newCompany,
        });
    } catch (error) {
        console.error("Error adding company:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getDataFromField = async (req, res) => {
    const { elementId } = req.query;
    const appId = req.user?.app_id;

    if (appId === null || appId === undefined) {
        return res.status(400).send({ msg: "Please login" });
    }

    if (!elementId) {
        return res.status(400).send({ msg: "Schema name is required" });
    }

    try {
        const model = Object.hasOwn(LOOKUP_MODELS, elementId) ? LOOKUP_MODELS[elementId] : null;

        if (!model) {
            return res.status(404).send({ msg: `Schema ${elementId} not found` });
        }

        // Fetch data based on app_id
        const data = await model.findAll({
            where: {
                app_id: appId,
            },
        });

        res.status(200).json({ message: "Data fetched successfully", data });
    } catch (error) {
        console.error("Error fetching data from schema:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getAllCompanies = async (req, res) => {
    try {
        const appId = req.user?.app_id;
        if (!appId) {
            return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
        }

        // Get pagination and optional filter parameters from query
        let { page = 1, limit = 50, companyName, state, city, status } = req.query;
        page = Math.max(1, Number(page) || 1);
        limit = Math.max(10, Number(limit) || 50); // Minimum 10 records per page
        const offset = (page - 1) * limit;

        // Build filter conditions
        let whereCondition = { app_id: appId };

        if (companyName) {
            whereCondition.companyName = { [Op.like]: `%${companyName}%` };
        }
        if (state) whereCondition.state = state;
        if (city) whereCondition.city = city;
        if (status) whereCondition.status = status;

        // Fetch paginated companies
        const { rows: companies, count: totalCompanies } = await Company.findAndCountAll({
            where: whereCondition,
            order: [["createdAt", "DESC"]],
            limit,
            offset,
        });

        return res.status(200).json({
            success: true,
            companies,
            totalCompanies,
            totalPages: Math.ceil(totalCompanies / limit),
            currentPage: page,
        });
    } catch (error) {
        console.error("Error fetching companies:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message,
        });
    }
};

export const getCompanyById = async (req, res) => {
    try {
        const appId = req.user?.app_id;
        if (!appId) {
            return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
        }

        const { id } = req.params;
        console.log("Company ID:", id);
        const company = await Company.findOne({
            where: { id, app_id: appId },
            include: [
                // Include any related models if needed
            ]
        });

        if (!company) {
            return res.status(404).json({ success: false, message: "Company not found" });
        }

        return res.status(200).json({
            success: true,
            data: company
        });
    } catch (error) {
        console.error("Error fetching company:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

export const uploadFile = async (req, res) => {
    console.log(req.body)
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        const newFile = await Documents.create({
            filename: req.file.filename,
            filepath: `/uploads/${req.file.filename}`,
            status: 'Pending',
            notes: req.body.notes
        });

        return res.status(201).json({ success: true, message: "File uploaded successfully", file: newFile });
    } catch (error) {
        console.error("Error uploading file:", error);
        return res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const deleteFile = async (req, res) => {
    const id = req.params.id;
    const appId = req.user?.app_id;
    if (!appId) {
        return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
    }
    try {
        const doc = await Documents.findByPk(id);
        if (!doc) {
            return res.status(404).json({ success: false, message: "File not found" });
        }

        // optionally remove the physical file
        const fullPath = path.join(__dirname, '..', 'public', 'Documents', doc.filename);
        fs.unlink(fullPath, err => {
            if (err && err.code !== 'ENOENT') {
                console.warn("Could not delete file from disk:", err);
            }
            // whether or not unlink fails, delete DB record
            doc.destroy()
                .then(() => res.json({ success: true, message: "File deleted successfully" }))
                .catch(dErr => {
                    console.error("DB destroy error:", dErr);
                    res.status(500).json({ success: false, message: "Error deleting record" });
                });
        });

    } catch (error) {
        console.error("Error in deleteFile:", error);
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const getFiles = async (req, res) => {
    try {
        const appId = req.user?.app_id;
        if (!appId) {
            return res.status(401).json({ success: false, message: "Unauthorized: Please log in" });
        }
        const files = await Documents.findAll({ order: [['createdAt', 'DESC']] });
        return res.status(200).json({ success: true, files });
    } catch (error) {
        console.error("Error fetching files:", error);
        return res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const downloadFile = async (req, res) => {
    try {
        const { id } = req.query;
        const file = await Documents.findByPk(id);
        if (!file) {
            return res.status(404).json({ success: false, message: "File not found" });
        }

        const filePath = path.join(__dirname, '../public/Documents', file.filename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: "File not found on server" });
        }

        return res.download(filePath, file.filename);
    } catch (error) {
        console.error("Error downloading file:", error);
        return res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const updateFileStatus = async (req, res) => {
    try {
        const { id } = req.query;
        const file = await Documents.findByPk(id);
        if (!file) {
            return res.status(404).json({ success: false, message: "File not found" });
        }

        file.status = file.status === "Pending" ? "Uploaded" : "Pending";
        await file.save();

        return res.status(200).json({ success: true, message: "Status updated successfully", file });
    } catch (error) {
        console.error("Error updating file status:", error);
        return res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const getEmployeePermissions = async (req, res) => {
    const { emp_id } = req.params;
    const appId = req.user?.app_id;

    if (!appId) {
        return res.status(400).send({ msg: "Please login" });
    }

    try {
        const permissions = await UserPermissions.findOne({
            where: { emp_id, app_id: appId }
        });

        if (!permissions) {
            return res.status(200).json({
                message: "No permissions found",
                permissions: {}
            });
        }

        res.status(200).json({
            message: "Permissions retrieved successfully",
            permissions: permissions.permissions
        });
    } catch (error) {
        console.error("Error fetching permissions:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

// Update employee permissions
export const updateEmployeePermissions = async (req, res) => {
    const { employeeId, permissions } = req.body;
    const appId = req.user?.app_id;

    if (!appId) {
        return res.status(400).send({ msg: "Please login" });
    }

    if (!employeeId || !permissions) {
        return res.status(400).json({ message: "Employee ID and permissions are required" });
    }

    try {
        const existing = await UserPermissions.findOne({
            where: { emp_id: employeeId, app_id: appId }
        });

        let result;
        if (existing) {
            result = await UserPermissions.update(
                { permissions },
                { where: { emp_id: employeeId, app_id: appId } }
            );
        } else {
            result = await UserPermissions.create({
                app_id: appId,
                emp_id: employeeId,
                permissions
            });
        }

        res.status(200).json({
            message: "Permissions updated successfully",
            permissions: result
        });
    } catch (error) {
        console.error("Error updating permissions:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};