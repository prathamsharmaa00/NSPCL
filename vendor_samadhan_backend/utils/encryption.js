// utils/encryption.js
const crypto = require("crypto");

// Must be 32 bytes (256 bits) for AES-256
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;
const IV_LENGTH = 16; // AES block size (16 bytes)

if (!ENCRYPTION_KEY) {
  throw new Error("ENCRYPTION_KEY not set");
}

function encrypt(text) {
  // ✅ FIX: If text is null/undefined/empty, return it as is or empty string
  if (!text) return text;

  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(
      "aes-256-cbc",
      Buffer.from(ENCRYPTION_KEY, "hex"),
      iv
    );
    let encrypted = cipher.update(String(text)); // Ensure text is string
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString("hex") + ":" + encrypted.toString("hex");
  } catch (error) {
    console.error("Encryption error:", error);
    return text; // Fallback: return original text if encrypt fails
  }
}

function decrypt(text) {
  // ✅ FIX: Check if text is valid format (iv:content)
  if (!text || typeof text !== "string" || !text.includes(":")) {
    return text; // Return as-is if not encrypted
  }

  try {
    const textParts = text.split(":");
    const ivHex = textParts.shift();
    const encryptedHex = textParts.join(":");

    // ✅ FIX: Ensure IV is correct length before crashing
    if (!ivHex || ivHex.length !== IV_LENGTH * 2) {
      return text;
    }

    const iv = Buffer.from(ivHex, "hex");
    const encryptedText = Buffer.from(encryptedHex, "hex");

    const decipher = crypto.createDecipheriv(
      "aes-256-cbc",
      Buffer.from(ENCRYPTION_KEY, "hex"),
      iv
    );
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
  } catch (error) {
    // console.error("Decryption error:", error.message);
    console.log("Encrypting:", text);
    console.log("Decrypting:", text);

    // If decryption fails (e.g. wrong key or bad format), return original text
    return text;
  }
}

module.exports = { encrypt, decrypt };
