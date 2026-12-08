import express from "express";
var router = express.Router();
import fs from "fs";
import path from "path";
import multer from "multer";
import { addDepartment, login, logoutFromEverywhere, getDataFromField, logout, getSession, addVendorType, addCompany, getAllCompanies, getCompanyById, uploadFile, getFiles, downloadFile, updateFileStatus, getEmployeePermissions, updateEmployeePermissions, deleteFile } from "../controllers/EnTctrl.js";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));


const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, path.join(__dirname, "../public/Documents"));
    },
    filename: function (req, file, cb) {
      cb(null, Date.now() + path.extname(file.originalname)); // Append timestamp to file name
    },
  });
  const upload = multer({ storage: storage });


// Current logged-in user + permissions (used by the React app on load)
router.get("/session", getSession);

router.post("/login", login);
router.post("/logout", logout);
router.post("/logoutFromEverywhere", logoutFromEverywhere);

router.post('/files/upload', upload.single('file'), uploadFile);
router.get('/files/get', getFiles);
router.get('/files/download', downloadFile);
router.patch('/files/update-status', updateFileStatus);
router.delete('/files/delete/:id', deleteFile);

router.get("/getDataFromField", getDataFromField);
router.post("/addDept", addDepartment);
router.post("/addVendorType", addVendorType);
router.get('/getStates', (req, res) => {
  fs.readFile(path.join(__dirname, '../public/json', 'State.json'), 'utf8', (err, data) => {
    if (err) {
      res.status(500).send('Error reading the file');
      return;
    }
    res.send(data);
    
  });
});
router.get('/cities', (req, res) => {
  fs.readFile(path.join(__dirname, '../public/json', 'City.json'), 'utf8', (err, data) => {
    if (err) {
      res.status(500).send('Error reading the file');
      return;
    }
    res.json(JSON.parse(data));
  });
});

router.post('/saveCompany',addCompany)
router.get('/get-companies',getAllCompanies)
router.get('/getCompanyDetails/:id',getCompanyById)

router.get('/admin/employee-permissions/:emp_id', getEmployeePermissions);
router.post('/admin/update-permissions', updateEmployeePermissions);
export {router};
