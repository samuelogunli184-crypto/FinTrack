const mongoose = require("mongoose");
const crypto = require("crypto");
const PaymentTransaction = require("../models/PaymentTransaction");
const UserSubscription = require("../models/UserSubscription");
const User = require("../models/User");
const { recordSiteEvent } = require("./siteAnalytics");

function amountToKobo(amount) {
  if (typeof amount !== "string" || !/^\d+\.\d{2}$/.test(amount)) return null;
  const [whole, fraction] = amount.split(".");
  const value = Number(whole) * 100 + Number(fraction);
  return Number.isSafeInteger(value) ? value : null;
}

function validateVerifiedPayment(payment, checkout, user) {
  const amountKobo = amountToKobo(payment.amount);
  if (!checkout || checkout.status !== "completed" || checkout.payment_status !== "succeeded") return "Bachs has not confirmed a successful payment.";
  if (checkout.checkout_id !== payment.providerCheckoutId || checkout.reference !== payment.reference) return "The verified checkout does not match this payment.";
  if (checkout.currency !== "NGN" || checkout.billing_currency !== "NGN" || checkout.amount !== payment.amount || amountKobo !== payment.amountKobo) return "The verified amount or currency does not match the selected plan.";
  if (checkout.recurring !== null || checkout.session_mode !== "CART") return "Only one-time product checkouts can activate a FinTrack subscription.";

  const products = checkout.products;
  if (!Array.isArray(products) || products.length !== 1) return "The verified checkout products do not match the selected plan.";
  const [product] = products;
  if (product.product_id !== payment.providerProductId
    || product.quantity !== 1
    || product.price_type !== "fixed"
    || product.currency !== "NGN"
    || product.unit_amount !== payment.amount
    || product.line_total !== payment.amount) {
    return "The verified checkout products do not match the selected plan.";
  }

  const charge = checkout.charge;
  if (!charge
    || charge.status !== "succeeded"
    || charge.billing_reason !== "purchase"
    || charge.currency !== "NGN"
    || charge.amount !== payment.amount) {
    return "Bachs has not confirmed the expected one-time NGN charge.";
  }

  const checkoutEmail = checkout.customer?.email || checkout.customer_details?.email;
  if (typeof checkoutEmail !== "string" || checkoutEmail.toLowerCase() !== user.email.toLowerCase()) return "The verified payment customer does not match this account.";

  const metadata = checkout.metadata;
  if (!metadata || String(metadata.userId) !== String(payment.user) || metadata.plan !== payment.plan || metadata.billingInterval !== payment.billingInterval) {
    return "The verified payment metadata does not match the saved plan selection.";
  }
  return "";
}

function addAccessPeriod(start, interval) {
  const durationDays = interval === "yearly" ? 365 : interval === "monthly" ? 30 : 0;
  if (!durationDays) throw new Error("The subscription billing interval is invalid.");
  return new Date(start.getTime() + durationDays * 24 * 60 * 60 * 1000);
}

function paymentSummary(payment) {
  return {
    reference: payment.reference,
    plan: payment.plan,
    billingInterval: payment.billingInterval,
    amount: payment.amount || "",
    amountKobo: payment.amountKobo,
    currency: payment.currency || "NGN",
    paidAt: payment.paidAt || null,
  };
}

async function activateVerifiedPayment(payment, checkout, user) {
  const validationError = validateVerifiedPayment(payment, checkout, user);
  if (validationError) {
    await PaymentTransaction.updateOne(
      { _id: payment._id, status: { $ne: "success" } },
      { $set: { status: "review", failureReason: validationError } },
    );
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
      const paidAt = new Date(checkout.completed_at || checkout.charge.created_at || Date.now());
      if (Number.isNaN(paidAt.getTime())) throw Object.assign(new Error("Bachs returned an invalid payment timestamp."), { status: 502 });
      const canExtend = previous
        && ["active", "non_renewing", "attention"].includes(previous.status)
        && previous.currentPeriodEnd > paidAt;
      const periodStart = canExtend ? previous.currentPeriodEnd : paidAt;
      const periodEnd = addAccessPeriod(periodStart, savedPayment.billingInterval);

      await UserSubscription.findOneAndUpdate(
        { user: savedPayment.user },
        { $set: {
          plan: savedPayment.plan,
          billingInterval: savedPayment.billingInterval,
          provider: "bachs",
          status: "active",
          paystackPlanCode: "",
          paystackSubscriptionCode: "",
          providerProductId: savedPayment.providerProductId,
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
          lastPaymentReference: savedPayment.reference,
        } },
        { upsert: true, new: true, session, runValidators: true },
      );

      savedPayment.status = "success";
      savedPayment.providerTransactionId = String(checkout.charge.payment_id || checkout.charge.id || "");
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
    await recordSiteEvent({ eventId: `payment-completed-${referenceHash}`, event: "payment_completed", path: "/payment/callback", visitorHash: payment.analyticsVisitorHash || "", sessionHash: payment.analyticsSessionHash, source: "Bachs", userAgent: "" });
  }
  const savedPayment = await PaymentTransaction.findOne({ reference: payment.reference }).lean();
  return { status: "success", payment: paymentSummary(savedPayment), subscription };
}

module.exports = { amountToKobo, validateVerifiedPayment, addAccessPeriod, paymentSummary, activateVerifiedPayment };
