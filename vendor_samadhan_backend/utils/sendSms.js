exports.sendSMS = async (phone, message) => {
  console.log(`📱 SMS to ${phone}: ${message}`);

  // Production example:
  // await axios.post("SMS_PROVIDER_API", { phone, message })
};
