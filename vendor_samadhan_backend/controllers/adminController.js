const issue = require("../models/Issue");
const Vendor = require("../models/Vendor");
const Suggestion = require("../models/Suggestion");
const mongoose = require("mongoose");

exports.getDashboardSummary = async (req, res) => {
  // 1. Get the logged-in admin's location (e.g., "Bhilai")
  try {
    const myLocation = req.user.location;
    // 2. Force the filter: Only count docs where Branch matches admin's location
    const filter = myLocation === "Corporate" ? {} : { Branch: myLocation };
    const total = await issue.countDocuments(filter);
    const submitted = await issue.countDocuments({
      ...filter,
      status: "Submitted",
    });
    const inProgress = await issue.countDocuments({
      ...filter,
      status: "In-Progress",
    });
    const resolved = await issue.countDocuments({
      ...filter,
      status: "Resolved",
    });
    const latest = await issue.find(filter).sort("-createdAt").limit(10);

    res.json({
      stats: { total, submitted, inProgress, resolved },
      latest,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.getissues = async (req, res) => {
  try {
    const { status, category, startDate, endDate } = req.query;
    // --- LOGIC CHANGE FOR CORPORATE ---
    const query = {};

    // Only apply location restriction if NOT Corporate
    if (req.user.location !== "Corporate") {
      query.Branch = req.user.location;
    }

    // Apply other filters
    if (status) query.status = status;
    if (category) query.category = category;

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const issues = await issue
      .find(query)
      .populate("vendor", "VendorName companyName") // Good to see who filed it
      .sort("-createdAt");

    res.json(issues);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

exports.getissueById = async (req, res) => {
  try {
    // ✅ FIX: Use a different variable name like 'foundIssue'
    const foundIssue = await issue
      .findById(req.params.id)
      .populate("vendor", "VendorName companyName email phone");

    if (!foundIssue)
      return res.status(404).json({ message: "Issue not found" });

    // Allow access if Admin is Corporate OR if locations match
    if (
      req.user.location !== "Corporate" &&
      foundIssue.Branch !== req.user.location
    ) {
      return res.status(403).json({
        message: "Access Denied: Issue belongs to another plant",
      });
    }

    res.json(foundIssue);
  } catch (err) {
    console.error("getIssueById error:", err); // Added logging
    res.status(500).json({ message: "Server error" });
  }
};

exports.updateissueStatus = async (req, res) => {
  try {
    const { status, adminRemark } = req.body;

    // ✅ FIX: Use 'foundIssue' to avoid conflict with model 'issue'
    const foundIssue = await issue.findById(req.params.id);

    if (!foundIssue)
      return res.status(404).json({ message: "Issue not found" });

    // Security Check
    if (
      req.user.location !== "Corporate" &&
      foundIssue.Branch !== req.user.location
    ) {
      return res.status(403).json({ message: "Access Denied" });
    }

    if (status) foundIssue.status = status;
    if (adminRemark) {
      foundIssue.adminRemark = adminRemark;
    }
    if (status === "Resolved") foundIssue.resolvedAt = new Date();

    await foundIssue.save();
    res.json(foundIssue);
  } catch (err) {
    console.error("updateIssueStatus error:", err); // Added logging
    res.status(500).json({ message: "Server error" });
  }
};

exports.getVendors = async (req, res) => {
  try {
    const { search } = req.query;

    // --- LOGIC CHANGE FOR CORPORATE ---
    const q = {};

    // Only filter by Branch if NOT Corporate
    // Note: Vendors use 'Branch', Admin uses 'location'
    if (req.user.location !== "Corporate") {
      q.Branch = req.user.location;
    }

    if (search) {
      q.$or = [
        { email: { $regex: search, $options: "i" } },
        { VendorName: { $regex: search, $options: "i" } }, // Check DB field name carefully
        { companyName: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
      ];
    }

    const vendors = await Vendor.find(q).sort("VendorName");
    res.json(vendors);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.getAdminProfile = async (req, res) => res.json(req.user);

exports.listSuggestions = async (req, res) => {
  try {
    const { page = 1, limit = 20, sort = "-createdAt", status, q } = req.query;
    const query = {};
    if (status) query.status = status;
    if (q) {
      // basic regex search across description & category
      query.$or = [{ description: { $regex: q, $options: "i" } }];
    }
    const parsedPage = Math.max(1, parseInt(page, 10));
    const parsedLimit = Math.max(1, parseInt(limit, 10));
    const skip = (parsedPage - 1) * parsedLimit;

    const [items, total] = await Promise.all([
      Suggestion.find(query)
        .populate("vendor", "VendorName companyName vendorId ")
        .sort(sort)
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      Suggestion.countDocuments(query),
    ]);

    // status counts for progress bars
    const statusCountsAgg = await Suggestion.aggregate([
      { $match: query }, // Filter aggregation by location too
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);
    const statusCounts = statusCountsAgg.reduce((acc, cur) => {
      acc[cur._id] = cur.count;
      return acc;
    }, {});

    res.json({
      meta: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        pages: Math.ceil(total / parsedLimit),
      },
      statusCounts,
      data: items,
    });
  } catch (err) {
    console.log("Error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * Admin: get single suggestion with vendor details
 */
exports.getSuggestionByIdAdmin = async (req, res) => {
  try {
    const suggestion = await Suggestion.findById(req.params.id).populate(
      "vendor",
      "VendorName companyName vendorId email phone"
    );

    if (!suggestion)
      return res.status(404).json({ message: "Suggestion not found" });
    res.json(suggestion);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.updateSuggestionStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const suggestion = await Suggestion.findById(req.params.id);
    if (!suggestion)
      return res.status(404).json({ message: "Suggestion not found" });

    if (status) suggestion.status = status;

    if (status && status !== "Submitted") suggestion.reviewedAt = new Date();

    await suggestion.save();

    const populated = await Suggestion.findById(suggestion._id).populate(
      "vendor",
      "VendorName companyName vendorId"
    );

    res.json({ message: "Suggestion updated", suggestion: populated });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
