const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const paystack = require("../services/paystack");
const fulfillment = require("../services/paymentFulfillment");
const PaymentTransaction = require("../models/PaymentTransaction");
const UserSubscription = require("../models/UserSubscription");
const { router, signatureIsValid } = require("../routes/paymentRoutes");

process.env.JWT_SECRET = "payment-flow-test-secret";
process.env.PAYSTACK_SECRET_KEY = "sk_test_payment_flow";
const userId = "507f1f77bcf86cd799439031";
const token = jwt.sign({ userId }, process.env.JWT_SECRET);
const plusUserId = "507f1f77bcf86cd799439032";
const proUserId = "507f1f77bcf86cd799439033";

async function withServer(run) {
  const app = express();
  app.use(express.json());
  app.use("/api/payments", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  try { await run(`http://127.0.0.1:${server.address().port}/api/payments`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("payment initialization requires authentication and rejects invalid plan input", async () => {
  await withServer(async base => {
    const unauthenticated = await fetch(`${base}/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: "Plus", billingInterval: "monthly" }) });
    assert.equal(unauthenticated.status, 401);
    const invalid = await fetch(`${base}/initialize`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ plan: "Enterprise", billingInterval: "monthly" }) });
    assert.equal(invalid.status, 400);
  });
});

test("configured plan verification checks Paystack amount/currency/interval before initialization", async () => {
  const originalFetch = global.fetch;
  process.env.PAYSTACK_PLAN_PLUS_MONTHLY = "PLN_test_plus_monthly";
  global.fetch = async (url, options) => {
    assert.match(String(url), /\/plan\/PLN_test_plus_monthly$/);
    assert.equal(options.headers.Authorization, `Bearer ${process.env.PAYSTACK_SECRET_KEY}`);
    return new Response(JSON.stringify({ status: true, data: { plan_code: "PLN_test_plus_monthly", amount: 250000, currency: "NGN", interval: "monthly" } }), { status: 200 });
  };
  try {
    const result = await paystack.verifyConfiguredPlan("Plus", "monthly", { Plus: { prices: { monthly: 2500 } } });
    assert.deepEqual(result, { code: "PLN_test_plus_monthly", amountKobo: 250000 });
  } finally { global.fetch = originalFetch; }
});

test("authenticated checkout initialization persists a pending reference and returns only the Paystack URL", async () => {
  const originalFetch = global.fetch;
  const originalFindById = User.findById;
  const originalSubscriptionFindOne = UserSubscription.findOne;
  const originalCreate = PaymentTransaction.create;
  process.env.PAYSTACK_PLAN_PLUS_MONTHLY = "PLN_test_plus_monthly";
  process.env.PAYSTACK_CALLBACK_URL = "http://localhost:5173/payment/callback";
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: userId, email: "user@example.com", accountStatus: "active" }) }) });
  UserSubscription.findOne = () => ({ lean: async () => null });
  let persisted;
  PaymentTransaction.create = async value => {
    persisted = { ...value, save: async () => {} };
    return persisted;
  };
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    if (String(url).endsWith("/plan/PLN_test_plus_monthly")) {
      return new Response(JSON.stringify({ status: true, data: { plan_code: "PLN_test_plus_monthly", amount: 250000, currency: "NGN", interval: "monthly" } }), { status: 200 });
    }
    assert.match(String(url), /\/transaction\/initialize$/);
    const request = JSON.parse(options.body);
    assert.equal(request.email, "user@example.com");
    assert.equal(request.metadata.userId, userId);
    assert.equal(request.plan, "PLN_test_plus_monthly");
    return new Response(JSON.stringify({ status: true, data: { authorization_url: "https://checkout.paystack.com/test-reference" } }), { status: 200 });
  };
  try {
    await withServer(async base => {
      const response = await fetch(`${base}/initialize`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ plan: "Plus", billingInterval: "monthly" }) });
      assert.equal(response.status, 201);
      const result = await response.json();
      assert.equal(result.authorizationUrl, "https://checkout.paystack.com/test-reference");
      assert.equal(result.amountKobo, 250000);
      assert.equal(Object.hasOwn(result, "secret"), false);
      assert.equal(persisted.status, "pending");
      assert.match(persisted.reference, /^FT-/);
    });
  } finally {
    global.fetch = originalFetch;
    User.findById = originalFindById;
    UserSubscription.findOne = originalSubscriptionFindOne;
    PaymentTransaction.create = originalCreate;
  }
});

test("successful verification validation checks ownership metadata, while failed and mismatched charges are rejected", () => {
  const payment = { user: userId, reference: "FT-test", amountKobo: 250000, plan: "Plus", billingInterval: "monthly", planCode: "PLN_test" };
  const charge = { status: "success", reference: payment.reference, amount: payment.amountKobo, currency: "NGN", customer: { email: "user@example.com" }, metadata: { userId, plan: "Plus", billingInterval: "monthly" } };
  assert.equal(fulfillment.validateVerifiedPayment(payment, charge, "user@example.com"), "");
  assert.match(fulfillment.validateVerifiedPayment(payment, { ...charge, status: "failed" }, "user@example.com"), /not confirmed/);
  assert.match(fulfillment.validateVerifiedPayment(payment, { ...charge, amount: 100 }, "user@example.com"), /amount or currency/);
});

test("payment callback verification returns details only after backend fulfillment succeeds", async () => {
  const mongoose = require("mongoose");
  const originalFetch = global.fetch;
  const originalUserFindById = User.findById;
  const originalUserUpdate = User.updateOne;
  const originalPaymentFindOne = PaymentTransaction.findOne;
  const originalSubscriptionFindOne = UserSubscription.findOne;
  const originalSubscriptionUpsert = UserSubscription.findOneAndUpdate;
  const originalStartSession = mongoose.startSession;
  const reference = "FT-callback-success";
  const saved = { _id: "payment-id", user: userId, reference, amountKobo: 250000, currency: "NGN", plan: "Plus", billingInterval: "monthly", planCode: "PLN_test", status: "pending", save: async () => {} };
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: userId, email: "user@example.com", accountStatus: "active" }) }) });
  User.updateOne = async () => ({});
  PaymentTransaction.findOne = filter => filter.user
    ? Promise.resolve(saved)
    : { lean: async () => ({ status: "pending" }), session: async () => saved };
  const subscription = { user: userId, plan: "Plus", status: "active", billingInterval: "monthly", currentPeriodEnd: new Date("2026-11-01T12:00:00.000Z") };
  UserSubscription.findOne = () => ({ session: async () => null, lean: async () => subscription });
  UserSubscription.findOneAndUpdate = async () => subscription;
  mongoose.startSession = async () => ({ withTransaction: async callback => callback(), endSession: async () => {} });
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    assert.match(String(url), new RegExp(`/transaction/verify/${reference}$`));
    return new Response(JSON.stringify({ status: true, data: {
      id: 4321, status: "success", reference, amount: 250000, currency: "NGN", paid_at: "2026-10-01T12:00:00.000Z",
      customer: { email: "user@example.com" }, metadata: { userId, plan: "Plus", billingInterval: "monthly" },
    } }), { status: 200 });
  };
  try {
    await withServer(async base => {
      const response = await fetch(`${base}/verify/${reference}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.status, "success");
      assert.equal(body.payment.reference, reference);
      assert.equal(body.payment.plan, "Plus");
      assert.equal(body.payment.billingInterval, "monthly");
      assert.equal(body.payment.amountKobo, 250000);
      assert.equal(body.subscription.plan, "Plus");
      assert.equal(saved.status, "success");
    });
  } finally {
    global.fetch = originalFetch;
    User.findById = originalUserFindById;
    User.updateOne = originalUserUpdate;
    PaymentTransaction.findOne = originalPaymentFindOne;
    UserSubscription.findOne = originalSubscriptionFindOne;
    UserSubscription.findOneAndUpdate = originalSubscriptionUpsert;
    mongoose.startSession = originalStartSession;
  }
});

test("cancelled Paystack checkout stays failed and is reported as cancelled to the callback", async () => {
  const originalFetch = global.fetch;
  const originalFindById = User.findById;
  const originalPaymentFindOne = PaymentTransaction.findOne;
  const reference = "FT-abandoned-checkout";
  const saved = { user: userId, reference, status: "pending", failureReason: "", save: async () => {} };
  User.findById = () => ({ select: () => ({ lean: async () => ({ email: "user@example.com", accountStatus: "active" }) }) });
  PaymentTransaction.findOne = () => Promise.resolve(saved);
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    return new Response(JSON.stringify({ status: true, data: { status: "abandoned", reference, gateway_response: "Transaction abandoned" } }), { status: 200 });
  };
  try {
    await withServer(async base => {
      const response = await fetch(`${base}/verify/${reference}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(body.status, "cancelled");
      assert.equal(saved.status, "failed");
    });
  } finally {
    global.fetch = originalFetch;
    User.findById = originalFindById;
    PaymentTransaction.findOne = originalPaymentFindOne;
  }
});

test("payment verification rejects missing or malformed references before looking up payments", async () => {
  const originalFindOne = PaymentTransaction.findOne;
  let lookupCount = 0;
  PaymentTransaction.findOne = async () => { lookupCount += 1; return null; };
  try {
    await withServer(async base => {
      const missing = await fetch(`${base}/verify/`, { method: "POST", headers: { authorization: "Bearer " + token } });
      const malformed = await fetch(`${base}/verify/invalid_reference`, { method: "POST", headers: { authorization: "Bearer " + token } });
      assert.equal(missing.status, 404);
      assert.equal(malformed.status, 400);
      assert.equal(lookupCount, 0);
    });
  } finally {
    PaymentTransaction.findOne = originalFindOne;
  }
});

test("verification preserves explicit failed and pending Paystack results", async () => {
  const originalFetch = global.fetch;
  const originalUserFindById = User.findById;
  const originalPaymentFindOne = PaymentTransaction.findOne;
  const saved = { user: userId, reference: "FT-status-check", status: "pending", failureReason: "", save: async () => {} };
  User.findById = () => ({ select: () => ({ lean: async () => ({ email: "user@example.com", accountStatus: "active" }) }) });
  PaymentTransaction.findOne = () => Promise.resolve(saved);
  let providerStatus = "pending";
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    return new Response(JSON.stringify({ status: true, data: { status: providerStatus, reference: saved.reference, gateway_response: "Payment declined" } }), { status: 200 });
  };
  try {
    await withServer(async base => {
      const pending = await fetch(`${base}/verify/${saved.reference}`, { method: "POST", headers: { authorization: "Bearer " + token } });
      assert.equal((await pending.json()).status, "pending");
      assert.equal(saved.status, "pending");

      providerStatus = "failed";
      const failed = await fetch(`${base}/verify/${saved.reference}`, { method: "POST", headers: { authorization: "Bearer " + token } });
      assert.equal((await failed.json()).status, "failed");
      assert.equal(saved.status, "failed");
    });
  } finally {
    global.fetch = originalFetch;
    User.findById = originalUserFindById;
    PaymentTransaction.findOne = originalPaymentFindOne;
  }
});

test("repeated verification of a fulfilled payment returns success without calling Paystack again", async () => {
  const originalFetch = global.fetch;
  const originalPaymentFindOne = PaymentTransaction.findOne;
  const originalSubscriptionFindOne = UserSubscription.findOne;
  const saved = {
    user: userId,
    reference: "FT-already-fulfilled",
    status: "success",
    entitlementAppliedAt: new Date(),
    plan: "Plus",
    billingInterval: "monthly",
    amountKobo: 250000,
    currency: "NGN",
    paidAt: new Date(),
  };
  let providerCalls = 0;
  PaymentTransaction.findOne = () => Promise.resolve(saved);
  UserSubscription.findOne = () => ({ lean: async () => ({ plan: "Plus", status: "active" }) });
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    providerCalls += 1;
    throw new Error("Paystack must not be called for a fulfilled payment.");
  };
  try {
    await withServer(async base => {
      const response = await fetch(`${base}/verify/${saved.reference}`, { method: "POST", headers: { authorization: "Bearer " + token } });
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(body.status, "success");
      assert.equal(body.payment.reference, saved.reference);
      assert.equal(providerCalls, 0);
    });
  } finally {
    global.fetch = originalFetch;
    PaymentTransaction.findOne = originalPaymentFindOne;
    UserSubscription.findOne = originalSubscriptionFindOne;
  }
});

test("webhook signatures use the exact raw payload and reject invalid signatures", () => {
  const rawBody = Buffer.from('{"event":"charge.success","data":{"reference":"FT-test"}}');
  const signature = crypto.createHmac("sha512", process.env.PAYSTACK_SECRET_KEY).update(rawBody).digest("hex");
  assert.equal(signatureIsValid(rawBody, signature), true);
  assert.equal(signatureIsValid(Buffer.from(`${rawBody} `), signature), false);
  assert.equal(signatureIsValid(rawBody, "invalid"), false);
});

test("duplicate payment fulfillment exits without extending the subscription twice", async () => {
  const originalStartSession = require("mongoose").startSession;
  const originalFindOne = PaymentTransaction.findOne;
  const originalSubscriptionFindOne = require("../models/UserSubscription").findOne;
  let transactionStarted = false;
  require("mongoose").startSession = async () => { transactionStarted = true; throw new Error("should not start transaction"); };
  PaymentTransaction.findOne = () => ({ lean: async () => ({ user: userId, status: "success", entitlementAppliedAt: new Date() }) });
  require("../models/UserSubscription").findOne = () => ({ lean: async () => ({ plan: "Plus" }) });
  try {
    const payment = { user: userId, reference: "FT-test", amountKobo: 250000, plan: "Plus", billingInterval: "monthly", planCode: "PLN_test" };
    const charge = { status: "success", reference: payment.reference, amount: payment.amountKobo, currency: "NGN", customer: { email: "user@example.com" }, metadata: { userId, plan: "Plus", billingInterval: "monthly" } };
    await fulfillment.activateVerifiedPayment(payment, charge, { email: "user@example.com" });
    assert.equal(transactionStarted, false);
  } finally {
    require("mongoose").startSession = originalStartSession;
    PaymentTransaction.findOne = originalFindOne;
    require("../models/UserSubscription").findOne = originalSubscriptionFindOne;
  }
});

test("verified success applies exactly one period and records payment fulfillment", async () => {
  const mongoose = require("mongoose");
  const originalStartSession = mongoose.startSession;
  const originalPaymentFindOne = PaymentTransaction.findOne;
  const originalSubscriptionFindOne = UserSubscription.findOne;
  const originalSubscriptionUpsert = UserSubscription.findOneAndUpdate;
  const originalUserUpdate = require("../models/User").updateOne;
  const saved = { user: userId, reference: "FT-verified", amountKobo: 250000, plan: "Plus", billingInterval: "monthly", planCode: "PLN_test", status: "pending", save: async () => {} };
  let periodUpdate;
  PaymentTransaction.findOne = () => ({ lean: async () => ({ status: "pending" }), session: async () => saved });
  UserSubscription.findOne = () => ({ session: async () => null, lean: async () => ({ plan: "Plus" }) });
  UserSubscription.findOneAndUpdate = async (_filter, update) => { periodUpdate = update.$set; };
  require("../models/User").updateOne = async () => {};
  mongoose.startSession = async () => ({ withTransaction: async callback => callback(), endSession: async () => {} });
  try {
    const result = await fulfillment.activateVerifiedPayment(saved, {
      id: 123, status: "success", reference: saved.reference, amount: 250000, currency: "NGN", paid_at: "2026-10-01T12:00:00.000Z",
      customer: { email: "user@example.com" }, metadata: { userId, plan: "Plus", billingInterval: "monthly" },
    }, { email: "user@example.com" });
    assert.equal(result.status, "success");
    assert.equal(saved.status, "success");
    assert.equal(periodUpdate.plan, "Plus");
    assert.equal(periodUpdate.currentPeriodEnd.toISOString(), "2026-11-01T12:00:00.000Z");
  } finally {
    mongoose.startSession = originalStartSession;
    PaymentTransaction.findOne = originalPaymentFindOne;
    UserSubscription.findOne = originalSubscriptionFindOne;
    UserSubscription.findOneAndUpdate = originalSubscriptionUpsert;
    require("../models/User").updateOne = originalUserUpdate;
  }
});

test("subscription status is authenticated and isolated to the current user after refresh or relogin", async () => {
  const originalFindOne = UserSubscription.findOne;
  const paidSubscriptions = {
    [plusUserId]: { plan: "Plus", status: "active", billingInterval: "yearly", currentPeriodEnd: new Date(Date.now() + 86400000) },
    [proUserId]: { plan: "Pro", status: "active", billingInterval: "monthly", currentPeriodEnd: new Date(Date.now() + 86400000) },
  };
  UserSubscription.findOne = filter => ({ lean: async () => {
    assert.ok([userId, plusUserId, proUserId].includes(String(filter.user)));
    return paidSubscriptions[String(filter.user)] || null;
  } });
  try {
    await withServer(async base => {
      const unauthorized = await fetch(`${base}/me`);
      assert.equal(unauthorized.status, 401);
      for (const [id, expectedPlan] of [[userId, "Free"], [plusUserId, "Plus"], [proUserId, "Pro"], [plusUserId, "Plus"]]) {
        const userToken = jwt.sign({ userId: id }, process.env.JWT_SECRET);
        const response = await fetch(`${base}/me`, { headers: { authorization: `Bearer ${userToken}` } });
        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.entitlement.plan, expectedPlan);
      }
    });
  } finally { UserSubscription.findOne = originalFindOne; }
});
