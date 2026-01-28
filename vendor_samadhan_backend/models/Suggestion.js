const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema(
  {
    fileName: String,
    fileUrl: String,
    fileType: String,
    fileSize: Number,
  },
  { _id: false }
);

const suggestionSchema = new mongoose.Schema(
  {
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
    },

    //title: { type: String, trim: true, maxlength: 150 }, // optional small title
    description: { type: String, maxlength: 1000 },
    attachment: attachmentSchema,
    status: {
      type: String,
      enum: ["Submitted", "Reviewed", "Implemented", "Rejected"],
      default: "Submitted",
    },
    reviewedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model("Suggestion", suggestionSchema);
