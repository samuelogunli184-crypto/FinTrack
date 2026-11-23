const mongoose = require("mongoose");

const bachsWebhookEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true, index: true },
  type: { type: String, required: true },
  checkoutId: { type: String, default: "" },
  reference: { type: String, default: "" },
  outcome: { type: String, enum: ["fulfilled", "ignored", "review"], required: true },
}, { timestamps: true });

module.exports = mongoose.model("BachsWebhookEvent", bachsWebhookEventSchema);
