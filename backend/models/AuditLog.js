const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  action: { type: String, required: true, index: true },
  targetId: { type: String, default: "", index: true },
  severity: { type: String, enum: ["info", "warning", "critical"], default: "info", index: true },
  outcome: { type: String, enum: ["success", "failure"], required: true },
  ipAddress: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now, index: true },
}, { versionKey: false });

module.exports = mongoose.model("AuditLog", auditLogSchema);
