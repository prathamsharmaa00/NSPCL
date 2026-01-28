require("dotenv").config();
const connectDB = require("../config/db");
const Admin = require("../models/Admin");

const superAdminData = {
  name: "Super Admin",
  email: process.env.ADMIN_CORPORATE_EMAIL || "head.office@nspcl.local",
  password: process.env.ADMIN_CORPORATE_PASSWORD || "Admin@Corporate",
  location: "Corporate", // "Corporate" allows access to all branch data
  role: "superadmin",
};

(async () => {
  try {
    await connectDB();
    console.log("🔥 Starting Super Admin Reset...");

    // 1. WIPE ALL EXISTING ADMINS
    // This removes Bhilai, Durgapur, Rourkela, and any old Corporate admins
    const deleted = await Admin.deleteMany({});
    console.log(`🗑️  Deleted ${deleted.deletedCount} existing admins.`);

    // 2. Create the Single Super Admin
    await Admin.create(superAdminData);
    console.log("✅ Super Admin created successfully!");
    console.log(`📧 Email: ${superAdminData.email}`);
    console.log(`📍 Location: ${superAdminData.location} (Full Access)`);

    process.exit(0);
  } catch (err) {
    console.error("❌ Seed admin error:", err);
    process.exit(1);
  }
})();
