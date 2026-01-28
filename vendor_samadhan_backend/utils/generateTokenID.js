const issue = require("../models/Issue");

const generateTokenId = async () => {
  const timestamp = Date.now().toString().slice(-6); // Last 6 digits of time
  const random = Math.floor(100 + Math.random() * 900); // Random 3-digit number
  return `TKN-${timestamp}-${random}`;
};

module.exports = generateTokenId;
