const router = require("express").Router();

const { protect } = require("../middleware/auth");
const { getDashboardAnalytics } = require("../controllers/analyticsController");
const {
  getissues,
  getissueById,
  updateissueStatus,
  getAdminProfile,
  getVendors,
  listSuggestions,
  getSuggestionByIdAdmin,
  updateSuggestionStatus,
} = require("../controllers/adminController");

// Dashboard & Profile
router.get("/analytics", protect(["admin"]), getDashboardAnalytics);
router.get("/profile", protect(["admin"]), getAdminProfile);

// Vendor Management
router.get("/vendors", protect(["admin"]), getVendors);

// Issue Management
router.get("/issues", protect(["admin"]), getissues);
router.get("/issues/:id", protect(["admin"]), getissueById);
router.put("/issues/:id/status", protect(["admin"]), updateissueStatus);
// Suggestion Management
router.get("/suggestions", protect(["admin"]), listSuggestions);
router.get("/suggestions/:id", protect(["admin"]), getSuggestionByIdAdmin);
router.put(
  "/suggestions/:id/status",
  protect(["admin"]),
  updateSuggestionStatus
);

module.exports = router;
