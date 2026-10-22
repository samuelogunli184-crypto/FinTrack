const mongoose = require("mongoose");

const siteAnalyticsEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true, index: true },
  event: { type: String, required: true, index: true },
  path: { type: String, default: "", maxlength: 160 },
  visitorHash: { type: String, default: "", index: true },
  sessionHash: { type: String, default: "", index: true },
  checkoutReferenceHash: { type: String, default: "", index: true },
  source: { type: String, default: "Direct", maxlength: 120 },
  device: { type: String, default: "Unknown" },
  browser: { type: String, default: "Unknown" },
  createdAt: { type: Date, default: Date.now, index: true },
}, { versionKey: false });

siteAnalyticsEventSchema.index({ createdAt: -1, event: 1 });
siteAnalyticsEventSchema.index({ event: 1, path: 1, createdAt: -1 });

module.exports = mongoose.model("SiteAnalyticsEvent", siteAnalyticsEventSchema);
