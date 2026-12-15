import express from "express";
var router = express.Router();
import multer from "multer";
import path from "path";
import { saveEmployeeData, getAllEmployees, getEmployeeDetails, updateEmployeeData, getEmployeeLeads, getEmployeeLeadInteractions, getEmployeeClientInteractions, getExtra, saveOrUpdateExtra, updateEmployeeStatus } from "../controllers/HRctrl.js";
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


router.post("/emp-reg", upload.single("empImage"), saveEmployeeData);
router.post("/emp-update/:id", upload.single("empImage"), updateEmployeeData);
router.put("/update-employee-status/:id", updateEmployeeStatus); // { status: true | false }
router.get("/get-employees", getAllEmployees);
router.get('/emp-details/:id', getEmployeeDetails);
router.get('/:empId/leads',getEmployeeLeads);
router.get('/:empId/lead-interactions',getEmployeeLeadInteractions);
router.get('/:empId/client-interactions', getEmployeeClientInteractions);

router.get('/emp-extra-details/:id', getExtra);

// create or update extra details (multipart for profileImage)
router.post(
  '/emp-extra-details/:id',
  upload.any('documents'),
  saveOrUpdateExtra
);



export {router};
