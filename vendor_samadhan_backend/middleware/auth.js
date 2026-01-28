const jwt = require("jsonwebtoken");
const Vendor = require("../models/Vendor");
const Admin = require("../models/Admin");

const protect =
  (allowedRoles = []) =>
  async (req, res, next) => {
    try {
      let token;
      if (
        req.headers.authorization &&
        req.headers.authorization.startsWith("Bearer")
      ) {
        token = req.headers.authorization.split(" ")[1];
      }
      console.log(req.headers);
      if (!token) return res.status(401).json({ message: "Not authorized" });

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (decoded.type === "vendor" && allowedRoles.includes("vendor")) {
        req.user = await Vendor.findById(decoded.id).select("-password");
      } else if (decoded.type === "admin" && allowedRoles.includes("admin")) {
        req.user = await Admin.findById(decoded.id).select("-password");
      } else {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (!req.user) {
        return res
          .status(401)
          .json({ message: "Not authorized, user not found" });
      }

      next();
    } catch (err) {
      console.log("Error:", err.message);
      res.status(401).json({ message: "Token invalid or expired" });
    }
  };

module.exports = { protect, auth: protect(["vendor"]) };
