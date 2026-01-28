const Vendor = require("../models/Vendor");
const Admin = require("../models/Admin");
const generateToken = require("../utils/generateToken");
const { encrypt, decrypt } = require("../utils/encryption");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const { generateOTP } = require("../utils/generateOtp");
const { sendSMS } = require("../utils/sendSms");

exports.registerVendor = async (req, res) => {
  try {
    const {
      isMSME,
      VendorName,
      VendorType,
      companyName,
      Branch,
      phone,
      email,
      location,
      password,
      securityPin,
      registeredAddress,
    } = req.body;

    if (!VendorName || !email || !companyName || !phone || !password) {
      return res.status(400).json({ message: "Missing required fields" });
    }
    // PIN validation (optional but recommended)
    if (!securityPin || !/^\d{4}$/.test(String(securityPin))) {
      return res
        .status(400)
        .json({ message: "securityPin must be a 4-digit number" });
    }
    // Validate Branch & VendorType against allowed values (server-side)
    const allowedBranches = ["Rourkela", "Durgapur", "Bhilai", "Corporate"];
    const allowedVendorTypes = ["OEM", "Saler", "Dealer", "Trader"];

    if (Branch && !allowedBranches.includes(Branch)) {
      return res.status(400).json({ message: "Invalid Branch" });
    }
    if (VendorType && !allowedVendorTypes.includes(VendorType)) {
      return res.status(400).json({ message: "Invalid VendorType" });
    }

    const exists = await Vendor.findOne({ email });
    if (exists)
      return res.status(400).json({ message: "Vendor already exists" });

    const vendor = await Vendor.create({
      isMSME: isMSME || false,
      VendorName,
      VendorType,
      companyName,
      Branch,
      email: email.toLowerCase().trim(), // ✅ Force lowercase on register
      location,
      password, // Bcrypt handles this
      securityPin, // Bcrypt handles this
      phone: encrypt(phone),
      registeredAddress: encrypt(registeredAddress),
    });

    if (!vendor.vendorId) {
      vendor.vendorId = `VND-${Date.now().toString().slice(-6)}-${Math.floor(
        Math.random() * 900 + 100
      )}`;
      await vendor.save();
    }
    res.status(201).json({
      token: generateToken(vendor._id, "vendor"),
      vendor: {
        id: vendor._id,
        VendorName: vendor.VendorName,
        email: vendor.email,
        Branch: vendor.Branch,
        VendorType: vendor.VendorType,
        location: vendor.location,
        registeredAddress: decrypt(vendor.registeredAddress),
        vendorId: vendor.vendorId,
        isMSME: vendor.isMSME,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.loginVendor = async (req, res) => {
  try {
    const { email, password } = req.body;
    // ✅ Convert input to lowercase/trim to match DB
    const normalizedEmail = email.toLowerCase().trim();

    const vendor = await Vendor.findOne({ email: normalizedEmail });
    // const vendor = await Vendor.findOne({ email });
    if (!vendor)
      return res.status(400).json({ message: "Invalid credentials" });

    const match = await vendor.matchPassword(password);
    if (!match) return res.status(400).json({ message: "Invalid credentials" });
    // ✅ 2FA CHECK
    // 🔐 SMS 2FA FLOW
    if (vendor.isTwoFactorEnabled && vendor.twoFactorMethod === "sms") {
      try {
        const otp = generateOTP();

        vendor.twoFactorOTP = await bcrypt.hash(otp, 10);
        vendor.twoFactorOTPExpires = Date.now() + 5 * 60 * 1000;
        vendor.twoFactorOTPAttempts = 0;
        await vendor.save();

        const phone = decrypt(vendor.phone);
        if (!phone) {
          throw new Error("Phone number missing");
        }

        await sendSMS(phone, `Your Vendor Samadhan OTP is ${otp}`);

        const tempToken = jwt.sign(
          { id: vendor._id, purpose: "2fa" },
          process.env.JWT_SECRET,
          { expiresIn: "5m" }
        );

        return res.json({
          require2FA: true,
          tempToken,
          message: "OTP sent to registered mobile number",
        });
      } catch (err) {
        console.error("2FA Error:", err.message);
        return res.status(500).json({
          message: "Unable to send OTP. Please try again later.",
        });
      }
    }

    res.json({
      token: generateToken(vendor._id, "vendor"),
      vendor: {
        id: vendor._id,
        Vendorname: vendor.VendorName,
        email: vendor.email,
        isTwoFactorEnabled: vendor.isTwoFactorEnabled,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
exports.loginVerify2FA = async (req, res) => {
  const { tempToken, code } = req.body;

  const decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
  const vendor = await Vendor.findById(decoded.id);

  if (!vendor || !vendor.twoFactorOTP) {
    return res.status(401).json({ message: "Session expired" });
  }
  if (decoded.purpose !== "2fa") {
    return res.status(401).json({ message: "Invalid token purpose" });
  }

  if (vendor.twoFactorOTPExpires < Date.now()) {
    return res.status(400).json({ message: "OTP expired" });
  }

  const isValid = await bcrypt.compare(code, vendor.twoFactorOTP);
  if (!isValid) {
    vendor.twoFactorOTPAttempts += 1;
    await vendor.save();

    if (vendor.twoFactorOTPAttempts >= 3) {
      vendor.twoFactorOTP = undefined;
      vendor.twoFactorOTPExpires = undefined;
      vendor.twoFactorOTPAttempts = 0;
      await vendor.save();
      return res.status(429).json({ message: "Too many attempts. OTP reset." });
    }

    return res.status(400).json({ message: "Invalid OTP" });
  }

  // Cleanup
  vendor.twoFactorOTP = undefined;
  vendor.twoFactorOTPExpires = undefined;
  await vendor.save();

  res.json({
    token: generateToken(vendor._id, "vendor"),
    vendor: {
      id: vendor._id,
      VendorName: vendor.VendorName,
      email: vendor.email,
      isTwoFactorEnabled: true,
    },
  });
};

exports.loginVendorWithPin = async (req, res) => {
  try {
    const { email, securityPin } = req.body;

    if (!securityPin || !email) {
      return res
        .status(400)
        .json({ message: "Email and Security PIN are required" });
    }

    const vendor = await Vendor.findOne({ email });
    if (!vendor) {
      return res.status(400).json({ message: "User not found" });
    }
    // 2. Check ONLY this vendor's PIN
    const isMatch = await vendor.matchPin(securityPin);

    if (!isMatch) {
      // Audit Requirement: Generic error message to prevent enumeration
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // SUCCESS
    return res.json({
      token: generateToken(vendor._id, "vendor"),
      vendor: {
        id: vendor._id,
        VendorName: vendor.VendorName,
        email: vendor.email,
        vendorId: vendor.vendorId,
        loginMethod: "pin",
      },
    });
  } catch (err) {
    console.error("PIN Login Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// exports.loginVendorWithPin = async (req, res) => {
//   try {
//     const { securityPin } = req.body; // Get PIN from Body

//     if (!securityPin) {
//       return res.status(400).json({ message: "Security PIN is required" });
//     }

//     // 2. Find the vendor by Email
//     const vendor = await Vendor.findOne({ email });
//     if (!vendor) {
//       return res.status(404).json({ message: "Vendor not found" });
//     }

//     // 3. Check if they actually have a PIN set
//     if (!vendor.securityPin) {
//       return res
//         .status(400)
//         .json({ message: "Security PIN not set for this user" });
//     }

//     // 4. Match the PIN
//     const isMatch = await vendor.matchPin(securityPin);
//     if (!isMatch) {
//       return res.status(401).json({ message: "Invalid Security PIN" });
//     }

//     // 5. Success - Return Token
//     res.json({
//       token: generateToken(vendor._id, "vendor"),
//       vendor: {
//         id: vendor._id,
//         Vendorname: vendor.Vendorname,
//         email: vendor.email,
//         loginMethod: "pin",
//       },
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: "Server error" });
//   }
// };
exports.loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;
    const admin = await Admin.findOne({ email });
    if (!admin) return res.status(400).json({ message: "Invalid credentials" });

    const match = await admin.matchPassword(password);
    if (!match) return res.status(400).json({ message: "Invalid credentials" });

    res.json({
      token: generateToken(admin._id, "admin"),
      admin: { id: admin._id, name: admin.name },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.verifyIdentity = async (req, res) => {
  try {
    const { email, securityAnswer1, securityAnswer2 } = req.body;

    // securityAnswer1 = City (Location)
    // securityAnswer2 = Company Name

    if (!email || !securityAnswer1 || !securityAnswer2) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const vendor = await Vendor.findOne({ email });
    if (!vendor) {
      return res.status(404).json({ message: "Email not registered" });
    }

    // Normalizing strings (trim whitespace and convert to lowercase)
    // so "Raipur " matches "raipur"
    const dbLocation = (vendor.location || "").trim().toLowerCase();
    const inputLocation = securityAnswer1.trim().toLowerCase();

    const dbCompany = (vendor.companyName || "").trim().toLowerCase();
    const inputCompany = securityAnswer2.trim().toLowerCase();

    // Check matches
    if (dbLocation !== inputLocation || dbCompany !== inputCompany) {
      return res
        .status(400)
        .json({ message: "Security answers do not match our records" });
    }

    // SUCCESS: Generate a token that is valid for 10 minutes
    // This token acts as a "permission slip" to change the password/pin
    const tempToken = generateToken(vendor._id, "vendor");

    res.json({
      message: "Identity Verified",
      token: tempToken,
    });
  } catch (err) {
    console.error("Verification Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/* 2. RESET PASSWORD
  Requires the token from verifyIdentity
*/
exports.resetPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    const vendor = req.user; // Got from 'protect' middleware

    if (!newPassword) {
      return res.status(400).json({ message: "New password is required" });
    }

    // Mongoose 'pre-save' hook will automatically hash this
    vendor.password = newPassword;
    await vendor.save();

    res.json({ message: "Password updated successfully. Please login." });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/* 3. RESET PIN
  Requires the token from verifyIdentity
*/
exports.resetPin = async (req, res) => {
  try {
    const { newPin } = req.body;
    const vendor = req.user; // Got from 'protect' middleware

    if (!newPin || !/^\d{4}$/.test(String(newPin))) {
      return res.status(400).json({ message: "PIN must be a 4-digit number" });
    }

    // Mongoose 'pre-save' hook will automatically hash this
    vendor.securityPin = newPin;
    await vendor.save();

    res.json({ message: "Security PIN updated successfully." });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.enableSms2FA = async (req, res) => {
  const vendor = req.user;

  vendor.isTwoFactorEnabled = true;
  vendor.twoFactorMethod = "sms";

  await vendor.save();
  res.json({ message: "SMS based 2FA enabled successfully" });
};
exports.disableSms2FA = async (req, res) => {
  const vendor = req.user;

  vendor.isTwoFactorEnabled = false;
  vendor.twoFactorMethod = "none";
  vendor.twoFactorOTP = undefined;
  vendor.twoFactorOTPExpires = undefined;
  vendor.twoFactorOTPAttempts = 0;

  await vendor.save();

  res.json({ message: "2FA disabled successfully" });
};
