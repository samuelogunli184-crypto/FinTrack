const mongoose = require("mongoose");

const userSubscriptionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  plan: { type: String, enum: ["Plus", "Pro"], required: true },
  billingInterval: { type: String, enum: ["monthly", "yearly"], required: true },
  provider: { type: String, enum: ["paystack", "bachs"], required: true, default: "paystack" },
  status: { type: String, enum: ["active", "non_renewing", "attention", "cancelled", "expired"], required: true, default: "active", index: true },
  paystackPlanCode: { type: String, default: "" },
  paystackSubscriptionCode: { type: String, default: "", index: true },
  providerProductId: { type: String, default: "" },
  currentPeriodStart: { type: Date, required: true },
  currentPeriodEnd: { type: Date, required: true, index: true },
  lastPaymentReference: { type: String, required: true },
}, { timestamps: true });

module.exports = mongoose.model("UserSubscription", userSubscriptionSchema);
