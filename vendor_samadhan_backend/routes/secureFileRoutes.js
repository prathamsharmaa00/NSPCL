const express = require("express");
const router = express.Router();
const { auth } = require("../middleware/auth"); // Your existing auth middleware
const path = require("path");
const fs = require("fs");

router.get("/:filename", auth, (req, res) => {
  const filename = req.params.filename;
  // Prevent Directory Traversal Attacks (e.g. ../../etc/passwd)
  const safePath = path.normalize(filename).replace(/^(\.\.[\/\\])+/, "");
  const filepath = path.join(__dirname, "../uploads", safePath);

  if (fs.existsSync(filepath)) {
    res.sendFile(filepath);
  } else {
    res.status(404).json({ message: "File not found" });
  }
});

module.exports = router;
