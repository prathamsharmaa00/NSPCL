// const issue = require("../models/Issue");
// const mongoose = require("mongoose");

// exports.getDashboardAnalytics = async (req, res) => {
//   try {
//     const myLocation = req.user.location; // "Bhilai", "Durgapur", or "Corporate"

//     // 🔒 SECURITY: Strict Data Isolation
//     // Corporate sees all; Plants only see their own data.
//     const matchFilter =
//       myLocation === "Corporate" ? {} : { Branch: myLocation };

//     // 1. Trend Range (Last 14 Days)
//     const fourteenDaysAgo = new Date();
//     fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

//     const [
//       totalCount,
//       statusGroups,
//       categoryGroups,
//       trendData,
//       resolutionStats,
//       vendorTrendData, // 🆕 NEW: Advanced Metric
//     ] = await Promise.all([
//       // A. KPI Cards
//       issue.countDocuments(matchFilter),

//       // B. Pie Chart Data: Status
//       issue.aggregate([
//         { $match: matchFilter },
//         { $group: { _id: "$status", count: { $sum: 1 } } },
//       ]),

//       // C. Pie Chart Data: Category
//       issue.aggregate([
//         { $match: matchFilter },
//         { $group: { _id: "$category", count: { $sum: 1 } } },
//         { $sort: { count: -1 } },
//       ]),

//       // D. Line Chart Data: 14-Day Trend
//       issue.aggregate([
//         {
//           $match: {
//             ...matchFilter,
//             createdAt: { $gte: fourteenDaysAgo },
//           },
//         },
//         {
//           $group: {
//             _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
//             count: { $sum: 1 },
//           },
//         },
//         { $sort: { _id: 1 } },
//       ]),
//       issue.aggregate([
//         { $match: matchFilter },
//         { $group: { _id: "$category", count: { $sum: 1 } } },
//         { $sort: { count: -1 } },
//       ]),
//       // E. KPI: Overall Avg Resolution Time
//       issue.aggregate([
//         {
//           $match: {
//             ...matchFilter,
//             status: "Resolved",
//             resolvedAt: { $exists: true },
//           },
//         },
//         {
//           $project: {
//             duration: { $subtract: ["$resolvedAt", "$createdAt"] },
//           },
//         },
//         {
//           $group: {
//             _id: null,
//             avgDurationMs: { $avg: "$duration" },
//           },
//         },
//       ]),

//       // F. 🆕 Bar Chart Data: Avg Resolution Time per Category
//       issue.aggregate([
//         {
//           $match: {
//             ...matchFilter,
//             status: "Resolved",
//             resolvedAt: { $exists: true },
//           },
//         },
//         {
//           $project: {
//             category: 1,
//             duration: { $subtract: ["$resolvedAt", "$createdAt"] },
//           },
//         },
//         {
//           $group: {
//             _id: "$category",
//             avgTimeMs: { $avg: "$duration" },
//           },
//         },
//         { $sort: { avgTimeMs: -1 } }, // Slowest categories first
//       ]),
//     ]);

//     const submittedCount =
//       statusGroups.find((g) => g._id === "Submitted")?.count || 0;

//     // Response Rate Calculation
//     const responseRate =
//       totalCount > 0
//         ? (((totalCount - submittedCount) / totalCount) * 100).toFixed(1)
//         : 0;

//     // Convert Resolution Time to Days
//     const avgMs = resolutionStats[0]?.avgDurationMs || 0;
//     const avgDays = (avgMs / (1000 * 60 * 60 * 24)).toFixed(1);

//     res.json({
//       cards: {
//         totalissues: totalCount,
//         avgResolutionTime: avgDays,
//         responseRate: responseRate,
//       },
//       // 📊 Use this array for Pie Charts on Frontend
//       statusDist: statusGroups.map((item) => ({
//         status: item._id,
//         count: item.count,
//       })),
//       // 📊 Use this array for Category Distribution Pie Chart
//       categoryDist: categoryGroups.map((item) => ({
//         name: item._id,
//         value: item.count,
//       })),
//       // 📈 Use this array for Activity Line Chart
//       trend: trendData.map((item) => ({
//         date: item._id,
//         issues: item.count,
//       })),
//       // 📊 NEW: Use this for "Performance" Bar Chart
//       resolutionPerformance: categoryPerformance.map((item) => ({
//         category: item._id,
//         avgDays: (item.avgTimeMs / (1000 * 60 * 60 * 24)).toFixed(1),
//       })),
//     });
//   } catch (err) {
//     console.error("Analytics Error:", err);
//     res.status(500).json({ message: "Server error fetching analytics" });
//   }
// };

// File: controllers/analyticsController.js
const issue = require("../models/Issue");
const Vendor = require("../models/Vendor");
const mongoose = require("mongoose");

exports.getDashboardAnalytics = async (req, res) => {
  try {
    const myLocation = req.user.location;

    // 1. Define Filters
    const matchFilter =
      myLocation === "Corporate" ? {} : { Branch: myLocation };
    const vendorFilter =
      myLocation === "Corporate" ? {} : { Branch: myLocation };

    // 2. Set Date Range (Last 7 Days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [
      totalCount,
      statusGroups,
      categoryGroups,
      issueTrendData,
      resolutionStats,
      vendorTrendData, // Vendor Boarding Data
    ] = await Promise.all([
      // A. Total Issues
      issue.countDocuments(matchFilter),

      // B. Issues by Status
      issue.aggregate([
        { $match: matchFilter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      // C. Issues by Category
      issue.aggregate([
        { $match: matchFilter },
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // D. Issue Trend (Last 7 Days)
      issue.aggregate([
        {
          $match: {
            ...matchFilter,
            createdAt: { $gte: sevenDaysAgo },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // E. Resolution Stats
      issue.aggregate([
        {
          $match: {
            ...matchFilter,
            status: "Resolved",
            resolvedAt: { $exists: true },
          },
        },
        {
          $project: {
            duration: { $subtract: ["$resolvedAt", "$createdAt"] },
          },
        },
        {
          $group: {
            _id: null,
            avgDurationMs: { $avg: "$duration" },
          },
        },
      ]),

      // F. Vendor Boarding Trend (Last 7 Days)
      Vendor.aggregate([
        {
          $match: {
            ...vendorFilter,
            createdAt: { $gte: sevenDaysAgo },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const submittedCount =
      statusGroups.find((g) => g._id === "Submitted")?.count || 0;

    // Response Rate
    const responseRate =
      totalCount > 0
        ? (((totalCount - submittedCount) / totalCount) * 100).toFixed(1)
        : 0;

    // Avg Resolution Time
    const avgMs = resolutionStats[0]?.avgDurationMs || 0;
    const avgDays = (avgMs / (1000 * 60 * 60 * 24)).toFixed(0); // Rounded to whole number

    res.json({
      cards: {
        totalissues: totalCount,
        avgResolutionTime: avgDays,
        responseRate: responseRate,
      },
      statusDist: statusGroups.map((item) => ({
        status: item._id,
        count: item.count,
      })),
      categoryDist: categoryGroups.map((item) => ({
        name: item._id,
        value: item.count,
      })),
      trend: issueTrendData.map((item) => ({
        date: item._id,
        issues: item.count,
      })),
      // Map Vendor Trend
      vendorTrend: vendorTrendData.map((item) => ({
        date: item._id,
        count: item.count,
      })),
    });
  } catch (err) {
    console.error("Analytics Error:", err);
    res.status(500).json({ message: "Server error fetching analytics" });
  }
};
