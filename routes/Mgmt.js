import express from "express";
var router = express.Router();
import multer from "multer";
import path from "path";
import { saveHotelData, getAllHotels, getHotelById, updateHotelData, saveOrUpdateVendor, getVendorById, getAllVendors } from "../controllers/MgmtCtrl.js";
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





router.post("/hotelReg", upload.single("hotelImage"),saveHotelData);
router.put("/hotelReg/:hotelId",upload.single("hotelImage"), updateHotelData);

router.get("/get-hotels", getAllHotels);
router.get("/hotels/:hotelId", getHotelById);

router.post('/vendorReg', saveOrUpdateVendor);
router.get('/vendor-details/:id', getVendorById);
router.get('/get-vendors',getAllVendors)


export {router};
