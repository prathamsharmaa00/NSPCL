// controllers/suggestionController.js
const mongoose = require("mongoose");
const Suggestion = require("../models/Suggestion");

// exports.createSuggestion = async (req, res) => {
//   try {
//     // Accept either 'text' or 'description' from frontend (map description -> text)
//     const { category, text, ideaText, vendorId } = req.body;
//     const canonicalText =
//       typeof text !== "undefined" && String(text).trim() !== ""
//         ? String(text).trim()
//         : typeof description !== "undefined"
//         ? String(description).trim()
//         : "";

//     // Validate required schema fields
//     if (!category) {
//       return res.status(400).json({ message: "Category is required" });
//     }
//     // if (!canonicalText) {
//     //   return res
//     //     .status(400)
//     //     .json({ message: "text (or description) is required" });
//     // }

//     // If you want to require or validate vendorId when auth is not used, enable this block.
//     // Otherwise we'll ignore vendor and stay compatible with your current schema.
//     // if (vendorId) {
//     //   if (!mongoose.Types.ObjectId.isValid(vendorId)) {
//     //     return res.status(400).json({ message: "Invalid vendorId" });
//     //   }
//     //   const vendorExists = await Vendor.findById(vendorId).select("_id");
//     //   if (!vendorExists)
//     //     return res
//     //       .status(404)
//     //       .json({ message: "Vendor not found for provided vendorId" });
//     //   // If you choose to store vendor, uncomment vendor field in schema and add it to data below:
//     //   // data.vendor = vendorId;
//     // }

//     const data = {
//       category,
//       text: ideaText,
//     };

//     // Save attachmentName if file uploaded via multer
//     if (req.file) {
//       // Use originalname for display; filename for saved file name
//       data.attachmentName = req.file.originalname || req.file.filename || null;
//       // If you want to store an URL/path too, add a field to schema and set it here:
//       // data.attachmentUrl = `/uploads/${req.file.filename}`;
//     }

//     const suggestion = await Suggestion.create(data);
//     return res
//       .status(201)
//       .json({ message: "Suggestion submitted", suggestion });
//   } catch (err) {
//     console.error("createSuggestion error:", err);
//     return res.status(500).json({ message: "Server error" });
//   }
// };
exports.createSuggestion = async (req, res) => {
  try {
    const { description } = req.body;

    // 1. Validation: Only Description are strictly required
    if (!description)
      return res.status(400).json({ message: "Description are required" });

    // 2. Build the base data object

    const data = {
      vendor: req.user._id,
      description,
    };

    // 3. Check if a file exists. If yes, add it to the data object.
    // If no file exists, this block is skipped, and 'attachment' stays undefined (optional).
    if (req.file) {
      data.attachment = {
        fileName: req.file.originalname || req.file.filename,
        // Note: Ideally store full URL or relative path clearly
        fileUrl: `/uploads/${req.file.filename}`,
        fileType: req.file.mimetype,
        fileSize: req.file.size,
      };
    }

    // 4. CRITICAL FIX: Pass the 'data' object we just built
    // Previous error: You were passing 'attachment' directly, which was undefined
    const suggestion = await Suggestion.create(data);
    res.status(201).json({ message: "Suggestion submitted", suggestion });
  } catch (err) {
    console.error("createSuggestion Error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
};

// exports.listVendorSuggestions = async (req, res) => {
//   const items = await Suggestion.find({ vendor: req.user._id }).sort(
//     "-createdAt"
//   );
//   res.json(items);
// };
exports.listVendorSuggestions = async (req, res) => {
  try {
    // 1. Get query params from the frontend (Status dropdown, Page number)
    // Note: Suggestions don't have a 'tokenId' in your schema, so we filter mainly by status
    const { status, tokenId, page = 1, limit = 10 } = req.query;

    // 2. Base Query: Only show suggestions for the logged-in vendor
    const query = { vendor: req.user._id };

    // 3. Apply Status Filter (if user selected one in the dropdown)
    if (status) {
      query.status = status;
    }

    // 4. Pagination Logic
    const parsedPage = Math.max(1, parseInt(page, 10));
    const parsedLimit = Math.max(1, parseInt(limit, 10));
    const skip = (parsedPage - 1) * parsedLimit;

    // 5. Fetch Data and Count concurrently
    const [items, total] = await Promise.all([
      Suggestion.find(query)
        .select("status description createdAt attachment ") // Select fields needed for the list card
        .sort({ createdAt: -1 }) // Newest first
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      Suggestion.countDocuments(query),
    ]);

    // 6. Return response in the same format as Issues
    res.json({
      meta: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        pages: Math.ceil(total / parsedLimit),
      },
      data: items,
    });
  } catch (err) {
    console.error("listVendorSuggestions Error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
};

exports.getSuggestion = async (req, res) => {
  try {
    const s = await Suggestion.findOne({
      _id: req.params.id,
      vendor: req.user._id,
    });
    if (!s) return res.status(404).json({ message: "Suggestion not found" });
    res.json(s);
  } catch (err) {
    console.error("getSuggestion Error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
};

exports.updateSuggestion = async (req, res) => {
  try {
    const { id } = req.params;
    delete req.body.vendor;
    const updated = await Suggestion.findOneAndUpdate(
      { _id: id, vendor: req.user._id },
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!updated)
      return res.status(404).json({ message: "Suggestion not found" });
    res.json({ message: "Suggestion updated", suggestion: updated });
  } catch (err) {
    console.error("updateSuggestion Error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
};
