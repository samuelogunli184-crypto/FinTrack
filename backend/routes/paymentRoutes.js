const crypto = require("crypto");
const express = require("express");
const User = require("../models/User");
const PaymentTransaction = require("../models/PaymentTransaction");
const UserSubscription = require("../models/UserSubscription");
const authMiddleware = require("../middleware/authMiddleware");
const { PLANS, getEntitlement } = require("../services/subscriptionEntitlements");
const { verifyConfiguredPlan, initializeTransaction, verifyTransaction } = require("../services/paystack");
const { activateVerifiedPayment, validateRecurringWebhook } = require("../services/paymentFulfillment");
const { hashIdentifier, recordSiteEvent } = require("../services/siteAnalytics");

const router = express.Router();

function isValidCallbackUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && (url.protocol === "https:" || ["localhost", "127.0.0.1"].includes(url.hostname));
  } catch { return false; }
}

function signatureIsValid(rawBody, signature, secret = process.env.PAYSTACK_SECRET_KEY) {
  if (!Buffer.isBuffer(rawBody) || !signature || !secret || !/^[a-f\d]{128}$/i.test(signature)) return false;
  const expected = crypto.createHmac("sha512", secret).update(rawBody).digest();
  const received = Buffer.from(signature, "hex");
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

router.post("/webhook", async (req, res) => {
  if (!signatureIsValid(req.rawBody, req.get("x-paystack-signature"))) return res.status(401).json({ message: "Invalid webhook signature." });
  const event = req.body;
  if (!event || typeof event.event !== "string" || !event.data) return res.status(400).json({ message: "Invalid webhook event." });
  try {
    if (event.event === "charge.success" || (event.event === "invoice.update" && event.data.status === "success" && event.data.paid)) {
      const reference = event.data.reference || event.data.transaction?.reference;
      if (!reference) return res.status(200).json({ received: true });
      await processSuccessfulWebhook(reference, event.data);
    } else if (event.event === "subscription.create") {
      await attachSubscriptionCode(event.data);
    } else if (event.event === "subscription.not_renew") {
      const code = event.data.subscription_code || event.data.subscription?.subscription_code;
      if (code) await UserSubscription.updateOne({ paystackSubscriptionCode: code }, { $set: { status: "non_renewing" } });
    } else if (event.event === "subscription.disable") {
      const code = event.data.subscription_code || event.data.subscription?.subscription_code;
      if (code) await UserSubscription.updateOne({ paystackSubscriptionCode: code }, { $set: { status: "non_renewing" } });
    } else if (event.event === "invoice.payment_failed") {
      const code = event.data.subscription?.subscription_code;
      if (code) await UserSubscription.updateOne({ paystackSubscriptionCode: code, status: { $in: ["active", "non_renewing"] } }, { $set: { status: "attention" } });
    }
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Paystack webhook processing failed:", error.message);
    return res.status(error.status || 500).json({ message: "Webhook processing failed." });
  }
});

async function attachSubscriptionCode(data) {
  const code = data.subscription_code || data.subscription?.subscription_code;
  const planCode = data.plan?.plan_code;
  const email = data.customer?.email;
  if (!code || !planCode || !email) return;
  const user = await User.findOne({ email: email.toLowerCase() }).select("_id").lean();
  if (!user) return;
  const pending = await PaymentTransaction.findOne({ user: user._id, planCode, status: "pending", createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }).sort({ createdAt: -1 });
  if (pending) {
    pending.paystackSubscriptionCode = code;
    await pending.save();
  }
}

async function processSuccessfulWebhook(reference, eventData) {
  const payment = await PaymentTransaction.findOne({ reference });
  const providerCode = eventData.subscription?.subscription_code;
  if (payment) {
    if (payment.status === "success" && payment.entitlementAppliedAt) {
      if (providerCode && !payment.paystackSubscriptionCode) {
        await PaymentTransaction.updateOne({ _id: payment._id, paystackSubscriptionCode: "" }, { $set: { paystackSubscriptionCode: providerCode } });
        await UserSubscription.updateOne({ user: payment.user, paystackSubscriptionCode: "" }, { $set: { paystackSubscriptionCode: providerCode } });
      }
      return;
    }
    if (payment.status !== "pending") return;
    const [user, charge] = await Promise.all([
      User.findById(payment.user).select("email accountStatus").lean(),
      verifyTransaction(reference),
    ]);
    if (!user || user.accountStatus === "suspended") throw Object.assign(new Error("Payment account is unavailable."), { status: 409 });
    await activateVerifiedPayment(payment, charge, user, providerCode || "");
    return;
  }

  if (!providerCode) return;
  const subscription = await UserSubscription.findOne({ paystackSubscriptionCode: providerCode }).lean();
  if (!subscription) return;
  const [user, charge] = await Promise.all([
    User.findById(subscription.user).select("email accountStatus").lean(),
    verifyTransaction(reference),
  ]);
  if (!user || user.accountStatus === "suspended") throw Object.assign(new Error("Payment account is unavailable."), { status: 409 });
  const validationError = validateRecurringWebhook(charge, subscription, user.email);
  if (validationError) throw Object.assign(new Error(validationError), { status: 409 });
  const providerPlanCode = eventData.subscription?.plan?.plan_code;
  if (providerPlanCode && providerPlanCode !== subscription.paystackPlanCode) throw Object.assign(new Error("Webhook plan does not match the saved subscription."), { status: 409 });
  const paymentRenewal = await PaymentTransaction.create({
    user: subscription.user,
    reference,
    plan: subscription.plan,
    billingInterval: subscription.billingInterval,
    planCode: subscription.paystackPlanCode,
    amountKobo: charge.amount,
    currency: "NGN",
    status: "pending",
    paystackSubscriptionCode: providerCode,
  }).catch(async error => {
    if (error.code !== 11000) throw error;
    return PaymentTransaction.findOne({ reference });
  });
  if (!paymentRenewal || paymentRenewal.status === "success") return;
  await activateVerifiedPayment(paymentRenewal, charge, user, providerCode, { recurring: true });
}

router.post("/initialize", authMiddleware, async (req, res) => {
  const { plan, billingInterval } = req.body || {};
  if (!["Plus", "Pro"].includes(plan) || !["monthly", "yearly"].includes(billingInterval)) {
    return res.status(400).json({ message: "Choose a valid paid plan and billing interval." });
  }
  if (!process.env.PAYSTACK_CALLBACK_URL || !isValidCallbackUrl(process.env.PAYSTACK_CALLBACK_URL)) {
    return res.status(503).json({ message: "PAYSTACK_CALLBACK_URL must be configured before checkout is available." });
  }
  try {
    const user = await User.findById(req.user.userId).select("email accountStatus").lean();
    if (!user || user.accountStatus === "suspended") return res.status(403).json({ message: "This account cannot start a payment." });
    const { code, amountKobo } = await verifyConfiguredPlan(plan, billingInterval, PLANS);
    const reference = `FT-${crypto.randomUUID()}`;
    const analyticsVisitorHash = hashIdentifier(req.body?.visitorId || "");
    const analyticsSessionHash = hashIdentifier(req.body?.sessionId || "");
    const payment = await PaymentTransaction.create({
      user: user._id,
      reference,
      plan,
      billingInterval,
      planCode: code,
      amountKobo,
      currency: "NGN",
      status: "initializing",
      analyticsVisitorHash,
      analyticsSessionHash,
    });
    let checkout;
    try {
      checkout = await initializeTransaction({
        email: user.email,
        currency: "NGN",
        plan: code,
        reference,
        callback_url: process.env.PAYSTACK_CALLBACK_URL,
        metadata: { userId: String(user._id), plan, billingInterval },
      });
      const checkoutUrl = new URL(checkout.authorization_url);
      if (checkoutUrl.protocol !== "https:" || checkoutUrl.hostname !== "checkout.paystack.com") throw new Error("Paystack returned an invalid checkout URL.");
      payment.status = "pending";
      payment.checkoutUrl = checkoutUrl.toString();
      await payment.save();
      if (analyticsVisitorHash && analyticsSessionHash) await recordSiteEvent({ eventId: `checkout-${crypto.createHash("sha256").update(reference).digest("hex")}`, event: "checkout_started", path: "/payment/checkout", visitorHash: analyticsVisitorHash, sessionHash: analyticsSessionHash, source: req.body?.source || req.get("referer") || "", userAgent: req.get("user-agent") || "" });
    } catch (error) {
      payment.status = "failed";
      payment.failureReason = error.message.slice(0, 300);
      await payment.save();
      throw error;
    }
    return res.status(201).json({ authorizationUrl: payment.checkoutUrl, reference, plan, billingInterval, amountKobo });
  } catch (error) {
    console.error("Paystack initialization failed:", error.message);
    return res.status(error.status || 502).json({ message: error.status ? error.message : "Unable to start checkout. Please try again." });
  }
});

router.post("/verify/:reference", authMiddleware, async (req, res) => {
  const reference = typeof req.params.reference === "string" ? req.params.reference : "";
  if (!/^[A-Za-z0-9.=-]{1,100}$/.test(reference)) return res.status(400).json({ message: "Invalid payment reference." });
  try {
    const payment = await PaymentTransaction.findOne({ reference, user: req.user.userId });
    if (!payment) return res.status(404).json({ message: "Payment not found for this account." });
    if (payment.status === "success" && payment.entitlementAppliedAt) {
      return res.json({ status: "success", payment: { reference: payment.reference, plan: payment.plan, billingInterval: payment.billingInterval, amountKobo: payment.amountKobo, currency: payment.currency, paidAt: payment.paidAt }, subscription: await UserSubscription.findOne({ user: req.user.userId }).lean() });
    }
    if (payment.status !== "pending") {
      const cancelled = payment.status === "failed" && /abandon|cancel/i.test(payment.failureReason || "");
      return res.status(409).json({ status: cancelled ? "cancelled" : payment.status, message: payment.failureReason || "This payment cannot be verified." });
    }
    const user = await User.findById(req.user.userId).select("email accountStatus").lean();
    if (!user || user.accountStatus === "suspended") return res.status(403).json({ message: "This account cannot verify a payment." });
    const charge = await verifyTransaction(reference);
    if (charge.reference !== reference) return res.status(409).json({ status: "review", message: "Paystack returned a different reference." });
    if (charge.status !== "success") {
      if (charge.status === "failed" || charge.status === "abandoned") {
        payment.status = "failed";
        payment.failureReason = charge.gateway_response || charge.status;
        await payment.save();
        return res.json({ status: charge.status === "abandoned" ? "cancelled" : "failed", message: charge.status === "abandoned" ? "Checkout was abandoned before payment completed." : "Paystack did not complete this payment." });
      }
      return res.json({ status: "pending", message: "Paystack has not confirmed this payment yet." });
    }
    const result = await activateVerifiedPayment(payment, charge, user, charge.subscription?.subscription_code || "");
    return res.json(result);
  } catch (error) {
    console.error("Paystack verification failed:", error.message);
    return res.status(error.status || 502).json({ message: error.status ? error.message : "Unable to verify payment right now. Please retry." });
  }
});

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const now = new Date();
    const [entitlement, subscription] = await Promise.all([
      getEntitlement(req.user.userId, now),
      UserSubscription.findOne({ user: req.user.userId }).lean(),
    ]);
    const expired = subscription && subscription.currentPeriodEnd <= now;
    return res.json({ entitlement, subscription: subscription ? { ...subscription, status: expired ? "expired" : subscription.status } : null });
  } catch (error) {
    console.error("Subscription status failed:", error.message);
    return res.status(500).json({ message: "Unable to load subscription status." });
  }
});

module.exports = { router, signatureIsValid, processSuccessfulWebhook };
