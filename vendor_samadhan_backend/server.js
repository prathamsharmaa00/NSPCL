// require("dotenv").config();
// const express = require("express");
// const morgan = require("morgan");
// const cors = require("cors");
// const connectDB = require("./config/db");

// // routes
// const authRoutes = require("./routes/authRoutes");
// const vendorRoutes = require("./routes/vendorRoutes");
// const adminRoutes = require("./routes/adminRoutes");
// const suggestionRoutes = require("./routes/suggestionRoutes");
// const { errorHandler } = require("./middleware/errorHandler");

// const app = express();
// // 1. Connect to MongDB
// connectDB();
// //  2. Proper CORS setup – allow your admin frontend (8081)
// // const allowedOrigins = [
// //   "http://localhost:8081", // your admin web frontend
// //   // add more if needed:
// // ];

// // app.use(
// //   cors({
// //     origin: function (origin, callback) {
// //       // allow mobile apps / Postman / curl (no origin)
// //       if (!origin) return callback(null, true);
// //       if (allowedOrigins.includes(origin)) {
// //         return callback(null, true);
// //       }
// //       return callback(new Error("Not allowed by CORS"));
// //     },
// //     credentials: true,
// //   })
// // );
// // ✅ ADD THIS
// app.use(cors());
// //3. Common middlewares

// app.use(express.json());
// app.use(morgan("dev"));
// // 4. Health check  routes
// app.get("/", (req, res) => res.send("Vendor Samadhan Backend running"));
// // 5. Simple test API (you can hit this from frontend)
// app.get("/api/test", (req, res) => {
//   res.json({ message: "API working fine 🚀" });
// });
// //6. your main routes
// app.use("/api/auth", authRoutes);
// app.use("/api/vendor", vendorRoutes);

// app.use("/uploads", express.static("uploads"));

// app.use("/api/admin", adminRoutes);
// app.use("/api/suggestions", suggestionRoutes);
// app.use(errorHandler);
// // start server on port 5000(or from .env)
// const PORT = process.env.PORT || 5000;
// app.listen(PORT, () => console.log(`Server started on port ${PORT}`));

require("dotenv").config();
const express = require("express");
const morgan = require("morgan");
const cors = require("cors");
const helmet = require("helmet"); // ✅ Audit Req: Secure Headers
const rateLimit = require("express-rate-limit"); // ✅ Audit Req: DDoS Protection
const connectDB = require("./config/db");
const { errorHandler } = require("./middleware/errorHandler");

// Routes
const authRoutes = require("./routes/authRoutes");
const vendorRoutes = require("./routes/vendorRoutes");
const adminRoutes = require("./routes/adminRoutes");
const suggestionRoutes = require("./routes/suggestionRoutes");

const app = express();

// 1. Database Connection
connectDB();

// 2. Security Middleware (CRITICAL FOR AUDIT)
app.use(helmet()); // Enforces HSTS, X-Frame-Options, etc.

// 3. Strict CORS (Remove wildcard '*')
const allowedOrigins = [
  "http://localhost:8081",
  "https://your-production-domain.com",
];
app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

// 4. Rate Limiting (Prevent Brute Force)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: "Too many requests from this IP, please try again later.",
});
app.use(limiter);

// 5. Body Parsing (Limit payload size to prevent DoS)
app.use(express.json({ limit: "10kb" }));
app.use(morgan("dev"));

// 6. Routes
app.use("/api/auth", authRoutes);
app.use("/api/vendor", vendorRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/suggestions", suggestionRoutes);

// ❌ REMOVED: app.use("/uploads", express.static("uploads"));
// ✅ ADDED: Secure File Serving Route (See Step 4 below)
app.use("/api/files", require("./routes/secureFileRoutes"));

app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🔒 Secure Server started on port ${PORT}`));
