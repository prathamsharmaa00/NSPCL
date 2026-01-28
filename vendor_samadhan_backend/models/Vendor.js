const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

function generateVendorId() {
  // Example: VND-548372-837 (timestamp slice + random)
  const t = Date.now().toString().slice(-6);
  const r = Math.floor(Math.random() * 900) + 100; // 100..999
  return `VND-${t}-${r}`;
}

const vendorSchema = new mongoose.Schema(
  {
    VendorName: { type: String, required: true },
    companyName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    location: { type: String, default: "" }, // e.g. "Kolkata, West Bengal"
    password: { type: String, required: true },
    securityPin: { type: String, default: "" },
    registeredAddress: { type: String, default: "" }, // e.g. official company address
    isActive: { type: Boolean, default: true },
    vendorId: { type: String, unique: true },
    Branch: {
      type: String,
      enum: ["Rourkela", "Durgapur", "Bhilai", "Corporate"],
      default: "Corporate",
    },
    VendorType: {
      type: String,
      enum: ["OEM", "Saler", "Dealer", "Trader"],
      default: "Dealer",
    },
    isMSME: { type: Boolean, default: false },
    profilePicture: { type: String, default: "" },
    isTwoFactorEnabled: { type: Boolean, default: false },
    twoFactorOTP: { type: String },
    twoFactorOTPExpires: { type: Date },
    twoFactorOTPAttempts: { type: Number, default: 0 },
    twoFactorMethod: {
      type: String,
      enum: ["sms", "none"],
      default: "none",
    },
  },
  { timestamps: true }
);

vendorSchema.pre("save", async function (next) {
  try {
    if (this.isModified("password")) {
      const salt = await bcrypt.genSalt(10);
      this.password = await bcrypt.hash(this.password, salt);
    }

    if (this.isModified("securityPin") && this.securityPin) {
      const salt = await bcrypt.genSalt(10);
      this.securityPin = await bcrypt.hash(this.securityPin, salt);
    }

    // Ensure vendorId exists and is unique-ish (simple generation)
    if (!this.vendorId) {
      this.vendorId = generateVendorId();
    }

    next();
  } catch (err) {
    next(err);
  }
});

vendorSchema.methods.matchPassword = function (entered) {
  return bcrypt.compare(entered, this.password);
};
vendorSchema.methods.matchPin = function (enteredPin) {
  return bcrypt.compare(enteredPin, this.securityPin || "");
};

module.exports = mongoose.model("Vendor", vendorSchema);
