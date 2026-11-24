const crypto = require("crypto");
const express = require("express");
const User = require("../models/User");
const PaymentTransaction = require("../models/PaymentTransaction");
const UserSubscription = require("../models/UserSubscription");
const BachsWebhookEvent = require("../models/BachsWebhookEvent");
const authMiddleware = require("../middleware/authMiddleware");
const { getEntitlement } = require("../services/subscriptionEntitlements");
const bachs = require("../services/bachs");
const { amountToKobo, paymentSummary, activateVerifiedPayment } = require("../services/paymentFulfillment");
const { hashIdentifier, recordSiteEvent } = require("../services/siteAnalytics");

const router = express.Router();
const PAID_PLANS = new Set(["Plus", "Pro"]);
const BILLING_INTERVALS = new Set(["monthly", "yearly"]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function checkoutUrlTokenPattern(identifier) {
  return new RegExp(`/c/${escapeRegex(identifier)}(?:[?#]|$)`);
}

function signatureIsValid(rawBody, signatureHeader, secret = process.env.BACHS_WEBHOOK_SECRET, now = Date.now()) {
  if (!Buffer.isBuffer(rawBody) || !signatureHeader || !secret) return false;
  const parts = signatureHeader.split(",").map(part => part.trim());
  const timestampPart = parts.find(part => part.startsWith("t="));
  const timestamp = timestampPart?.slice(2);
  if (!/^\d{1,12}$/.test(timestamp || "")) return false;
  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) || Math.abs(Math.floor(now / 1000) - timestampSeconds) > 300) return false;
  const signatures = parts.filter(part => part.startsWith("v1=")).map(part => part.slice(3)).filter(value => /^[a-f\d]{64}$/i.test(value));
  if (!signatures.length) return false;

  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
  return signatures.some(signature => {
    const received = Buffer.from(signature, "hex");
    return expected.length === received.length && crypto.timingSafeEqual(expected, received);
  });
}

async function saveWebhookReceipt(event, outcome) {
  try {
    await BachsWebhookEvent.create({
      eventId: event.id,
      type: event.type,
      checkoutId: event.data?.checkout_id || "",
      reference: event.data?.reference || "",
      outcome,
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
}

function eventSignalsPaidCheckout(event) {
  if (event.type === "checkout.completed") {
    return event.data.status === "completed" && event.data.mode === "payment" && event.data.payment_status === "paid";
  }
  return event.type === "collection.succeeded" && event.data.status === "SUCCEEDED";
}

async function processBachsWebhook(event) {
  if (await BachsWebhookEvent.exists({ eventId: event.id })) return "duplicate";
  if (!["checkout.completed", "collection.succeeded"].includes(event.type) || !eventSignalsPaidCheckout(event)) {
    await saveWebhookReceipt(event, "ignored");
    return "ignored";
  }

  const checkoutId = event.data.checkout_id;
  if (typeof checkoutId !== "string" || !/^chk_[A-Za-z0-9]+$/.test(checkoutId)) {
    await saveWebhookReceipt(event, "ignored");
    return "ignored";
  }

  const lookup = [{ providerCheckoutId: checkoutId }];
  if (typeof event.data.reference === "string" && event.data.reference) lookup.push({ reference: event.data.reference });
  const payment = await PaymentTransaction.findOne({ provider: "bachs", $or: lookup });
  if (!payment) {
    await saveWebhookReceipt(event, "ignored");
    return "ignored";
  }

  if ((event.data.reference && event.data.reference !== payment.reference)
    || event.data.currency !== "NGN"
    || event.data.amount !== payment.amount) {
    await PaymentTransaction.updateOne(
      { _id: payment._id, status: { $ne: "success" } },
      { $set: { status: "review", failureReason: "The signed Bachs event did not match the saved payment amount, currency, or reference." } },
    );
    await saveWebhookReceipt(event, "review");
    return "review";
  }

  if (payment.status === "success" && payment.entitlementAppliedAt) {
    await saveWebhookReceipt(event, "fulfilled");
    return "fulfilled";
  }
  if (!["initializing", "pending"].includes(payment.status)) {
    await saveWebhookReceipt(event, "ignored");
    return "ignored";
  }

  const checkout = await bachs.getCheckoutSession(checkoutId);
  if (checkout.checkout_id !== checkoutId) throw Object.assign(new Error("Bachs returned a different checkout."), { status: 502 });
  if (payment.status === "initializing") {
    payment.providerCheckoutId = checkoutId;
    payment.status = "pending";
    await payment.save();
  }

  const user = await User.findById(payment.user).select("email accountStatus").lean();
  if (!user || user.accountStatus === "suspended") {
    await PaymentTransaction.updateOne(
      { _id: payment._id, status: { $ne: "success" } },
      { $set: { status: "review", failureReason: "Payment account is unavailable." } },
    );
    await saveWebhookReceipt(event, "review");
    return "review";
  }

  try {
    await activateVerifiedPayment(payment, checkout, user);
  } catch (error) {
    if (error.status !== 409) throw error;
    await saveWebhookReceipt(event, "review");
    return "review";
  }
  await saveWebhookReceipt(event, "fulfilled");
  return "fulfilled";
}

router.post("/webhook", async (req, res) => {
  if (!process.env.BACHS_WEBHOOK_SECRET) return res.status(503).json({ message: "Bachs webhook verification is not configured." });
  if (!signatureIsValid(req.rawBody, req.get("x-bachs-signature-v2"))) return res.status(400).json({ message: "Invalid webhook signature." });
  const event = req.body;
  if (!event || typeof event.id !== "string" || event.id.length > 128 || typeof event.type !== "string" || !event.data || typeof event.data !== "object") {
    return res.status(400).json({ message: "Invalid webhook event." });
  }

  try {
    const outcome = await processBachsWebhook(event);
    return res.status(200).json({ received: true, outcome });
  } catch (error) {
    console.error("Bachs webhook processing failed:", error.message);
    return res.status(error.status >= 500 ? error.status : 500).json({ message: "Webhook processing failed." });
  }
});

router.post("/initialize", authMiddleware, async (req, res) => {
  const { plan, billingInterval } = req.body || {};
  if (!PAID_PLANS.has(plan) || !BILLING_INTERVALS.has(billingInterval)) {
    return res.status(400).json({ message: "Choose a valid paid plan and billing interval." });
  }
  if (!bachs.isPublicHttpsUrl(process.env.BACHS_SUCCESS_URL) || !bachs.isPublicHttpsUrl(process.env.BACHS_CANCEL_URL)) {
    return res.status(503).json({ message: "BACHS_SUCCESS_URL and BACHS_CANCEL_URL must be public HTTPS URLs." });
  }

  try {
    const user = await User.findById(req.user.userId).select("email name accountStatus").lean();
    if (!user || user.accountStatus === "suspended") return res.status(403).json({ message: "This account cannot start a payment." });
    const { productId, amount } = await bachs.verifyProduct(plan, billingInterval);
    const reference = `FT-${crypto.randomUUID()}`;
    const analyticsVisitorHash = hashIdentifier(req.body?.visitorId || "");
    const analyticsSessionHash = hashIdentifier(req.body?.sessionId || "");
    const payment = await PaymentTransaction.create({
      user: user._id,
      reference,
      plan,
      billingInterval,
      provider: "bachs",
      providerProductId: productId,
      amount,
      amountKobo: amountToKobo(amount),
      currency: "NGN",
      status: "initializing",
      analyticsVisitorHash,
      analyticsSessionHash,
    });

    try {
      const checkout = await bachs.createCheckoutSession({
        productId,
        amount,
        email: user.email,
        name: user.name,
        reference,
        userId: user._id,
        plan,
        billingInterval,
      });
      if (checkout.reference !== reference) throw Object.assign(new Error("Bachs returned a different checkout reference."), { status: 502 });
      payment.status = "pending";
      payment.providerCheckoutId = checkout.checkout_id;
      payment.checkoutUrl = checkout.checkout_url;
      await payment.save();
      if (analyticsVisitorHash && analyticsSessionHash) await recordSiteEvent({
        eventId: `checkout-${crypto.createHash("sha256").update(reference).digest("hex")}`,
        event: "checkout_started",
        path: "/payment/checkout",
        visitorHash: analyticsVisitorHash,
        sessionHash: analyticsSessionHash,
        source: req.body?.source || req.get("referer") || "",
        userAgent: req.get("user-agent") || "",
      });

      return res.status(201).json({
        authorizationUrl: payment.checkoutUrl,
        checkoutUrl: payment.checkoutUrl,
        checkoutId: payment.providerCheckoutId,
        reference,
        plan,
        billingInterval,
        amount,
        currency: payment.currency,
      });
    } catch (error) {
      payment.status = "failed";
      payment.failureReason = error.message.slice(0, 300);
      await payment.save();
      throw error;
    }
  } catch (error) {
    console.error("Bachs checkout initialization failed:", error.message);
    return res.status(error.status || 502).json({ message: error.status ? error.message : "Unable to start checkout. Please try again." });
  }
});

router.post("/verify/:reference", authMiddleware, async (req, res) => {
  const identifier = typeof req.params.reference === "string" ? req.params.reference : "";
  if (!/^[A-Za-z0-9._=-]{1,128}$/.test(identifier)) return res.status(400).json({ message: "Invalid payment reference or checkout ID." });

  try {
    const payment = await PaymentTransaction.findOne({
      user: req.user.userId,
      $or: [
        { reference: identifier },
        { providerCheckoutId: identifier },
        { checkoutUrl: { $regex: checkoutUrlTokenPattern(identifier) } },
      ],
    });
    if (!payment) return res.status(404).json({ message: "Payment not found for this account." });
    if (payment.status === "success" && payment.entitlementAppliedAt) {
      return res.json({
        status: "success",
        payment: paymentSummary(payment),
        subscription: await UserSubscription.findOne({ user: req.user.userId }).lean(),
      });
    }
    if (payment.provider !== "bachs") return res.status(409).json({ status: "review", message: "Only Bachs payment checkouts can be verified by this endpoint." });
    if (payment.status !== "pending" || !payment.providerCheckoutId) {
      const cancelled = payment.status === "failed" && /abandon|cancel|expir/i.test(payment.failureReason || "");
      return res.status(409).json({ status: cancelled ? "cancelled" : payment.status, message: payment.failureReason || "This payment cannot be verified." });
    }

    const user = await User.findById(req.user.userId).select("email accountStatus").lean();
    if (!user || user.accountStatus === "suspended") return res.status(403).json({ message: "This account cannot verify a payment." });
    const checkout = await bachs.getCheckoutSession(payment.providerCheckoutId);
    if (checkout.checkout_id !== payment.providerCheckoutId) return res.status(409).json({ status: "review", message: "Bachs returned a different checkout." });
    if (checkout.status === "expired") {
      return res.json({ status: "pending", message: "The checkout expired, but Bachs may still confirm a payment already in progress." });
    }
    if (checkout.status === "cancelled") {
      payment.status = "failed";
      payment.failureReason = "Bachs did not complete this payment.";
      await payment.save();
      return res.json({ status: "cancelled", message: payment.failureReason });
    }
    if (checkout.status !== "completed" || checkout.payment_status !== "succeeded") {
      return res.json({ status: "pending", message: "Bachs has not confirmed this payment yet." });
    }

    const result = await activateVerifiedPayment(payment, checkout, user);
    return res.json(result);
  } catch (error) {
    console.error("Bachs payment verification failed:", error.message);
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

module.exports = { router, signatureIsValid, processBachsWebhook };
