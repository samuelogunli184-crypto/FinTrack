const mongoose = require("mongoose");

const paymentTransactionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  reference: { type: String, required: true, unique: true, index: true },
  plan: { type: String, enum: ["Plus", "Pro"], required: true },
  billingInterval: { type: String, enum: ["monthly", "yearly"], required: true },
  planCode: { type: String, required: true },
  amountKobo: { type: Number, required: true, min: 1 },
  currency: { type: String, enum: ["NGN"], default: "NGN" },
  status: { type: String, enum: ["initializing", "pending", "success", "failed", "review"], default: "initializing", index: true },
  checkoutUrl: { type: String, default: "" },
  providerTransactionId: { type: String, default: "" },
  paystackSubscriptionCode: { type: String, default: "" },
  paidAt: { type: Date, default: null },
  failureReason: { type: String, default: "" },
  entitlementAppliedAt: { type: Date, default: null },
  analyticsVisitorHash: { type: String, default: "" },
  analyticsSessionHash: { type: String, default: "" },
}, { timestamps: true });

module.exports = mongoose.model("PaymentTransaction", paymentTransactionSchema);
