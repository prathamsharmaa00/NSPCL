const mongoose = require("mongoose");

const issueSchema = new mongoose.Schema(
  {
    tokenId: { type: String, required: true, unique: true },
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
    },
    Branch: {
      type: String,
      enum: ["Bhilai", "Durgapur", "Rourkela", "Corporate"],
      required: true,
    },
    category: {
      type: String,
      enum: [
        "Payment Issue",
        "Tender Issue",
        "Technology Issue",
        "Contract Dispute",
        "Documentation Error",
        "Vendor Registration Issue ",
        "Delivery Issue",
        "Other",
      ],
      required: true,
    },
    referenceType: {
      type: String,
      enum: ["PO", "Tender", "None"],
      default: "None",
    },

    PONumber: { type: String },

    TenderNumber: { type: String },
    adminRemark: {
      type: String,
      default: "",
    },

    description: { type: String, required: true },
    attachment: {
      fileName: String,
      fileUrl: String,
      fileType: String,
    },
    status: {
      type: String,
      enum: ["Submitted", "In-Progress", "Resolved"],
      default: "Submitted",
    },
    resolvedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model("issue", issueSchema);
