// // routes/suggestionRoutes.js
const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
// create readable wrappers for routes
const protectVendor = protect(["vendor"]);

const suggestionCtrl = require("../controllers/suggestionController");
const upload = require("../utils/upload");

// Vendor: create a suggestion (multipart/form-data if attachment present)
router.post(
  "/",
  protectVendor,
  upload.single("attachment"),
  suggestionCtrl.createSuggestion
);
router.put("/:id", protectVendor, suggestionCtrl.updateSuggestion);
router.patch("/:id", protectVendor, suggestionCtrl.updateSuggestion);
router.get("/", protectVendor, suggestionCtrl.listVendorSuggestions);
router.get("/:id", protectVendor, suggestionCtrl.getSuggestion);
module.exports = router;
