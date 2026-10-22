const mongoose = require("mongoose");

const activityEventSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  event: { type: String, required: true, index: true },
  feature: { type: String, required: true, index: true },
  outcome: { type: String, enum: ["success", "failure"], default: "success" },
  createdAt: { type: Date, default: Date.now, index: true },
}, { versionKey: false });

activityEventSchema.index({ createdAt: -1, feature: 1 });
module.exports = mongoose.model("ActivityEvent", activityEventSchema);
