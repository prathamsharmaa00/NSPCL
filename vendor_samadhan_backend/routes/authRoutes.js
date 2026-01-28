const router = require("express").Router();
const {
  registerVendor,
  loginVendor,
  loginAdmin,
  loginVendorWithPin,
  verifyIdentity,
  resetPassword,
  resetPin,
  verify2FA,
  loginVerify2FA,
  enableSms2FA,
  disableSms2FA,
} = require("../controllers/authController");
const { auth } = require("../middleware/auth");
const { check, validationResult } = require("express-validator");

router.post("/vendor/register", registerVendor);

router.post(
  "/login",
  [
    check("email", "Please include a valid email").isEmail(),
    check("password", "Password is required").exists(),
  ],
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    // Proceed to controller...
    loginVendor(req, res, next);
  }
);
router.post("/vendor/quick-login", loginVendorWithPin);
router.post("/vendor/verify-identity", verifyIdentity);
router.post("/vendor/reset-password", auth, resetPassword);
router.post("/vendor/reset-pin", auth, resetPin);
router.post("/admin/login", loginAdmin);
router.post("/vendor/2fa/sms-enable", auth, enableSms2FA);
router.post("/vendor/login-2fa", loginVerify2FA);
router.post("/vendor/2fa/disable", auth, disableSms2FA);

module.exports = router;
