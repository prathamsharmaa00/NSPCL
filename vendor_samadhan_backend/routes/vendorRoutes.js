const router = require("express").Router();
const { auth } = require("../middleware/auth");
const upload = require("../utils/upload"); // Ensure this utility exists and uses Multer
const {
  getProfile,
  updateProfile,
  createissue,
  listissues,
  getissue,
} = require("../controllers/vendorController");

router.get("/profile", auth, getProfile);
router.put("/profile", auth, upload.single("avatar"), updateProfile);
router.post("/issues", auth, upload.single("attachment"), createissue);
router.get("/issues", auth, listissues);
router.get("/issues/:id", auth, getissue);

module.exports = router;
