const mongoose = require("mongoose");
const crypto = require("crypto");
const PaymentTransaction = require("../models/PaymentTransaction");
const UserSubscription = require("../models/UserSubscription");
const User = require("../models/User");
const { PLANS } = require("./subscriptionEntitlements");
const { getPlanCode, expectedPlanAmount } = require("./paystack");
const { recordSiteEvent } = require("./siteAnalytics");

function parseMetadata(value) {
  if (typeof value === "string") {
    try { return JSON.parse(value); } catch { return null; }
  }
  return value && typeof value === "object" ? value : null;
}

function validateVerifiedPayment(payment, charge, email) {
  if (!charge || charge.status !== "success") return "Paystack has not confirmed a successful payment.";
  if (charge.reference !== payment.reference) return "The verified reference does not match this payment.";
  if (charge.amount !== payment.amountKobo || charge.currency !== "NGN") return "The verified amount or currency does not match the selected plan.";
  if (charge.customer?.email?.toLowerCase() !== email.toLowerCase()) return "The verified payment customer does not match this account.";
  const metadata = parseMetadata(charge.metadata);
  if (!metadata || String(metadata.userId) !== String(payment.user) || metadata.plan !== payment.plan || metadata.billingInterval !== payment.billingInterval) {
    return "The verified payment metadata does not match the saved plan selection.";
  }
  const providerPlanCode = charge.plan_object?.plan_code || charge.plan?.plan_code;
  if (providerPlanCode && providerPlanCode !== payment.planCode) return "The verified Paystack plan does not match this payment.";
  return "";
}

function addBillingPeriod(start, interval) {
  const end = new Date(start);
  const originalDay = end.getUTCDate();
  if (interval === "yearly") {
    end.setUTCDate(1);
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    end.setUTCDate(Math.min(originalDay, lastDay));
  } else {
    end.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + 1);
    const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    end.setUTCDate(Math.min(originalDay, lastDay));
  }
  return end;
}

function paymentSummary(payment) {
  return {
    reference: payment.reference,
    plan: payment.plan,
    billingInterval: payment.billingInterval,
    amountKobo: payment.amountKobo,
    currency: payment.currency || "NGN",
    paidAt: payment.paidAt || null,
  };
}

async function activateVerifiedPayment(payment, charge, user, subscriptionCode = "", { recurring = false } = {}) {
  const validationError = recurring
    ? (charge?.status !== "success" || charge.reference !== payment.reference || charge.amount !== payment.amountKobo || charge.currency !== "NGN" || charge.customer?.email?.toLowerCase() !== user.email.toLowerCase()
      ? "The verified recurring payment does not match its saved account, reference, amount, or currency."
      : "")
    : validateVerifiedPayment(payment, charge, user.email);
  if (validationError) {
    await PaymentTransaction.updateOne({ _id: payment._id, status: { $ne: "success" } }, { $set: { status: "review", failureReason: validationError } });
    throw Object.assign(new Error(validationError), { status: 409 });
  }

  const alreadyApplied = await PaymentTransaction.findOne({ reference: payment.reference }).lean();
  if (alreadyApplied?.status === "success" && alreadyApplied.entitlementAppliedAt) {
    return { status: "success", payment: paymentSummary(alreadyApplied), subscription: await UserSubscription.findOne({ user: alreadyApplied.user }).lean() };
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const savedPayment = await PaymentTransaction.findOne({ reference: payment.reference }).session(session);
      if (!savedPayment) throw Object.assign(new Error("Payment record not found."), { status: 404 });
      if (savedPayment.status === "success" && savedPayment.entitlementAppliedAt) return;
      if (savedPayment.status !== "pending") throw Object.assign(new Error("This payment is not eligible for activation."), { status: 409 });

      const previous = await UserSubscription.findOne({ user: savedPayment.user }).session(session);
      const paidAt = charge.paid_at ? new Date(charge.paid_at) : new Date();
      const periodStart = previous?.status === "active" && previous.currentPeriodEnd > paidAt ? previous.currentPeriodEnd : paidAt;
      const periodEnd = addBillingPeriod(periodStart, savedPayment.billingInterval);
      const paystackSubscriptionCode = subscriptionCode || charge.subscription?.subscription_code || savedPayment.paystackSubscriptionCode || previous?.paystackSubscriptionCode || "";

      await UserSubscription.findOneAndUpdate(
        { user: savedPayment.user },
        { $set: {
          plan: savedPayment.plan,
          billingInterval: savedPayment.billingInterval,
          provider: "paystack",
          status: "active",
          paystackPlanCode: savedPayment.planCode,
          paystackSubscriptionCode,
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
          lastPaymentReference: savedPayment.reference,
        } },
        { upsert: true, new: true, session, runValidators: true },
      );

      savedPayment.status = "success";
      if (paystackSubscriptionCode) savedPayment.paystackSubscriptionCode = paystackSubscriptionCode;
      savedPayment.providerTransactionId = String(charge.id);
      savedPayment.paidAt = paidAt;
      savedPayment.entitlementAppliedAt = new Date();
      savedPayment.failureReason = "";
      await savedPayment.save({ session });
      await User.updateOne({ _id: savedPayment.user }, { $set: { plan: savedPayment.plan } }, { session });
    });
  } finally {
    await session.endSession();
  }

  const subscription = await UserSubscription.findOne({ user: payment.user }).lean();
  if (payment.analyticsSessionHash) {
    const referenceHash = crypto.createHash("sha256").update(payment.reference).digest("hex");
    await recordSiteEvent({ eventId: `payment-completed-${referenceHash}`, event: "payment_completed", path: "/payment/callback", visitorHash: payment.analyticsVisitorHash || "", sessionHash: payment.analyticsSessionHash, source: "Paystack", userAgent: "" });
  }
  return { status: "success", payment: paymentSummary({
    reference: payment.reference,
    plan: payment.plan,
    billingInterval: payment.billingInterval,
    amountKobo: payment.amountKobo,
    currency: payment.currency,
    paidAt: charge.paid_at || new Date(),
  }), subscription };
}

function validateRecurringWebhook(charge, subscription, customerEmail) {
  if (!charge || charge.status !== "success") return "Paystack has not confirmed a successful payment.";
  if (charge.amount !== expectedPlanAmount(subscription.plan, subscription.billingInterval, PLANS) || charge.currency !== "NGN") return "The recurring charge amount or currency does not match the subscription.";
  if (charge.customer?.email?.toLowerCase() !== customerEmail.toLowerCase()) return "The recurring charge customer does not match the subscription.";
  const code = getPlanCode(subscription.plan, subscription.billingInterval);
  const eventPlanCode = charge.subscription?.plan?.plan_code || charge.plan_object?.plan_code || charge.plan?.plan_code;
  if (eventPlanCode && eventPlanCode !== code) return "The recurring charge plan does not match the subscription.";
  return "";
}

module.exports = { parseMetadata, validateVerifiedPayment, addBillingPeriod, paymentSummary, activateVerifiedPayment, validateRecurringWebhook };
