const issue = require("../models/Issue");
const Vendor = require("../models/Vendor");
const { decrypt, encrypt } = require("../utils/encryption");
const generateTokenId = require("../utils/generateTokenID");
const axios = require("axios"); // Ensure axios is installed: npm install axios

exports.getProfile = async (req, res) => {
  try {
    const vendorDoc = req.user.toObject();
    delete vendorDoc.password;
    delete vendorDoc.securityPin;

    // 🔓 AUDIT REQUIREMENT: Decrypt data before sending to frontend
    // Use try-catch or safe checks in case data is legacy (not encrypted yet)
    if (vendorDoc.phone) {
      try {
        vendorDoc.phone = decrypt(vendorDoc.phone);
      } catch (e) {}
    }
    if (vendorDoc.registeredAddress) {
      try {
        vendorDoc.registeredAddress = decrypt(vendorDoc.registeredAddress);
      } catch (e) {}
    }
    res.set("Cache-Control", "no-store");
    res.json(vendorDoc);
  } catch (err) {
    console.error("Profile Fetch Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    // fetch vendor from DB
    const vendor = await Vendor.findById(req.user._id);
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });
    // 🔒 SECURITY FIX: Encrypt updates to sensitive fields
    if (req.body.phone !== undefined) {
      vendor.phone = encrypt(req.body.phone);
    }
    if (req.body.registeredAddress !== undefined) {
      vendor.registeredAddress = encrypt(req.body.registeredAddress);
    }

    const {
      VendorName,
      VendorType,
      companyName,
      Branch,
      phone,
      location,
      registeredAddress,
      password,
      securityPin,
      isActive,
      isMSME,
    } = req.body;

    // validate Branch/VendorType if provided
    const allowedBranches = ["Rourkela", "Durgapur", "Bhilai", "Corporate"];
    const allowedVendorTypes = ["OEM", "Saler", "Dealer", "Trader"];

    if (Branch && !allowedBranches.includes(Branch)) {
      return res.status(400).json({ message: "Invalid Branch" });
    }
    if (VendorType && !allowedVendorTypes.includes(VendorType)) {
      return res.status(400).json({ message: "Invalid VendorType" });
    }
    // update only when provided
    if (VendorName !== undefined) vendor.VendorName = VendorName;
    if (companyName !== undefined) vendor.companyName = companyName;
    if (phone !== undefined) vendor.phone = phone;
    if (location !== undefined) vendor.location = location;
    if (registeredAddress !== undefined)
      vendor.registeredAddress = registeredAddress;
    if (isActive !== undefined) vendor.isActive = isActive;
    if (isMSME !== undefined) vendor.isMSME = isMSME; // Saves true or false
    // password & pin: let schema pre-save hooks hash these
    if (password) vendor.password = password; // make sure schema has pre-save to hash
    if (securityPin) {
      if (!/^\d{4}$/.test(String(securityPin))) {
        return res
          .status(400)
          .json({ message: "securityPin must be a 4-digit number" });
      }
      vendor.securityPin = securityPin;
    }
    // 1. Handle File Upload (Avatar)
    if (req.file) {
      vendor.profilePicture = `/api/files/${req.file.filename}`;
    }

    await vendor.save();

    // const result = {
    //   id: vendor._id,
    //   VendorName: vendor.VendorName,
    //   VendorType: vendor.VendorType,
    //   companyName: vendor.companyName,
    //   Branch: vendor.Branch,
    //   phone: vendor.phone,
    //   email: vendor.email,
    //   location: vendor.location,
    //   registeredAddress: vendor.registeredAddress,
    //   vendorId: vendor.vendorId,
    //   isActive: vendor.isActive,
    //   isMSME: vendor.isMSME,
    //   profilePicture: vendor.profilePicture,
    //   updatedAt: vendor.updatedAt,
    // };
    // Construct response with DECRYPTED data
    const result = vendor.toObject();
    if (result.phone) result.phone = decrypt(result.phone);
    if (result.registeredAddress)
      result.registeredAddress = decrypt(result.registeredAddress);

    // Remove secrets
    delete result.password;
    delete result.securityPin;
    return res.json({ message: "Profile updated", vendor: result });
  } catch (err) {
    console.error("updateProfile ERROR:", err);
    return res.status(500).json({ message: "Server error" });
  }
};

exports.createissue = async (req, res) => {
  try {
    const {
      category,
      description,
      Branch,
      referenceType,
      PONumber,
      TenderNumber,
    } = req.body;

    if (!category || !description || !Branch) {
      return res
        .status(400)
        .json({ message: "Category, Description and Branch are required" });
    }

    const tokenId = await generateTokenId();

    // 1. Prepare Database Payload
    const payload = {
      tokenId,
      vendor: req.user._id,
      category,
      description,
      Branch,
      referenceType: referenceType || "None",
    };

    if (referenceType === "PO" && PONumber) payload.PONumber = PONumber;
    else if (referenceType === "Tender" && TenderNumber)
      payload.TenderNumber = TenderNumber;

    if (req.file) {
      payload.attachment = {
        fileName: req.file.originalname,
        fileUrl: `/uploads/${req.file.filename}`,
        fileType: req.file.mimetype,
        fileSize: req.file.size || 0,
      };
    }

    // 2. Save to Database
    const NewIssue = await issue.create(payload);
    // 3. Trigger Email via Apps Script (Async)
    // We don't "await" this if we don't want to make the user wait for the email to send

    sendEmailNotification(NewIssue, req.user);
    res.status(201).json({
      message: "Issue submitted",
      tokenId: NewIssue.tokenId,
      issue: NewIssue,
    });
  } catch (err) {
    console.error("create Issue error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Helper function to call your Apps Script API
async function sendEmailNotification(issueData, user) {
  try {
    const emailPayload = {
      apiKey: process.env.APPS_SCRIPT_KEY,
      to: "pratham.sharmaa00@gmail.com", // Or user.email if you want to notify the vendor
      subject: `New Issue Filed: ${issueData.tokenId} [${issueData.category}]`,
      body: `
        A new issue has been reported.

        Token ID: ${issueData.tokenId}
        Category: ${issueData.category}
        Branch: ${issueData.Branch}
        Description: ${issueData.description}
        Reference: ${issueData.referenceType} ${issueData.PONumber || issueData.TenderNumber || ""}

        Submitted by: ${user.name || "Vendor"} (${user.email})
      `,
    };

    await axios.post(process.env.APPS_SCRIPT_URL, emailPayload);
    console.log(`Email trigger sent for ${issueData.tokenId}`);
  } catch (error) {
    console.error("Failed to trigger Apps Script email:", error.message);
  }
}

// exports.listissues = async (req, res) => {
//   const issues = await issue.find({ vendor: req.user._id }).sort(
//     "-createdAt"
//   );
//   res.json(issues);
// };
exports.listissues = async (req, res) => {
  try {
    // Query params for frontend: status, tokenId (search), page, limit, category
    const { status, tokenId, page = 1, limit = 10, category } = req.query;
    const query = { vendor: req.user._id };

    if (status) query.status = status; // e.g. Submitted / In-Progress / Resolved
    if (tokenId) query.tokenId = { $regex: tokenId, $options: "i" }; // partial search allowed
    if (category) query.category = category;

    const skip = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);

    const [items, total] = await Promise.all([
      issue
        .find(query)
        .select(
          "tokenId category Branch status createdAt attachment description adminRemark ",
        ) // small payload
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10)),
      issue.countDocuments(query),
    ]);

    res.json({
      meta: {
        total,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        pages: Math.ceil(total / Math.max(1, limit)),
      },
      data: items,
    });
  } catch (err) {
    console.error("listIssues error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// exports.getissue = async (req, res) => {
//   const issue = await issue.findOne({
//     _id: req.params.id,
//     vendor: req.user._id,
//   });

//   if (!issue)
//     return res.status(404).json({ message: "issue not found" });

//   res.json(issue);
// };
exports.getissue = async (req, res) => {
  try {
    const issue = await issue
      .findOne({
        _id: req.params.id,
        vendor: req.user._id,
      })
      .populate("vendor", "VendorName vendorId"); // optional

    if (!issue) return res.status(404).json({ message: "Issue not found" });

    res.json({
      id: issue._id,
      tokenId: issue.tokenId,
      category: issue.category,
      Branch: issue.Branch,
      description: issue.description,
      status: issue.status,
      attachment: issue.attachment || null,
      createdAt: issue.createdAt,
      resolvedAt: issue.resolvedAt || null,
    });
  } catch (err) {
    console.log("Error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
};
