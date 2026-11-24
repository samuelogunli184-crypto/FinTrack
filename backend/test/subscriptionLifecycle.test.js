const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const PaymentTransaction = require("../models/PaymentTransaction");
const User = require("../models/User");
const UserSubscription = require("../models/UserSubscription");
const bachs = require("../services/bachs");
const { getEntitlement } = require("../services/subscriptionEntitlements");
const { activateVerifiedPayment, validateVerifiedPayment, addAccessPeriod } = require("../services/paymentFulfillment");
const { router: paymentRouter } = require("../routes/paymentRoutes");

process.env.JWT_SECRET = "subscription-lifecycle-test-secret";
const userId = "507f1f77bcf86cd799439099";
const otherUserId = "507f1f77bcf86cd799439098";
const user = { email: "lifecycle@example.com", accountStatus: "active" };

function makePayment(overrides = {}) {
  return {
    _id: "payment-lifecycle",
    user: userId,
    reference: "FT-lifecycle-reference",
    provider: "bachs",
    providerCheckoutId: "chk_lifecycle",
    providerProductId: "prod_plusmonthly",
    amount: "2500.00",
    amountKobo: 250000,
    currency: "NGN",
    plan: "Plus",
    billingInterval: "monthly",
    status: "pending",
    entitlementAppliedAt: null,
    analyticsSessionHash: "",
    save: async function () {},
    ...overrides,
  };
}

function makeCheckout(payment, overrides = {}) {
  return {
    checkout_id: payment.providerCheckoutId,
    status: "completed",
    payment_status: "succeeded",
    amount: payment.amount,
    currency: "NGN",
    billing_currency: "NGN",
    reference: payment.reference,
    recurring: null,
    session_mode: "CART",
    charge: { payment_id: "pay_lifecycle", status: "succeeded", billing_reason: "purchase", amount: payment.amount, currency: "NGN", created_at: "2026-01-01T00:00:00.000Z" },
    customer: { email: user.email },
    customer_details: null,
    products: [{ product_id: payment.providerProductId, quantity: 1, price_type: "fixed", currency: "NGN", unit_amount: payment.amount, line_total: payment.amount }],
    metadata: { userId, plan: payment.plan, billingInterval: payment.billingInterval },
    completed_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function installActivationMocks(payment, previous = null) {
  const originals = {
    paymentFindOne: PaymentTransaction.findOne,
    paymentUpdateOne: PaymentTransaction.updateOne,
    userFindById: User.findById,
    userUpdateOne: User.updateOne,
    subscriptionFindOne: UserSubscription.findOne,
    subscriptionFindOneAndUpdate: UserSubscription.findOneAndUpdate,
    startSession: mongoose.startSession,
  };
  let subscription = previous;
  let updates = 0;
  let subscriptionUpserts = 0;
  let subscriptionFilter;
  let subscriptionOptions;
  PaymentTransaction.findOne = filter => {
    if (filter.reference) return { lean: async () => payment, session: async () => payment };
    return { lean: async () => payment, session: async () => payment };
  };
  PaymentTransaction.updateOne = async () => { updates += 1; return {}; };
  User.findById = () => ({ select: () => ({ lean: async () => user }) });
  User.updateOne = async () => ({});
  UserSubscription.findOne = () => ({
    lean: async () => subscription,
    session: async () => subscription,
  });
  UserSubscription.findOneAndUpdate = async (filter, update, options) => {
    subscriptionUpserts += 1;
    subscriptionFilter = filter;
    subscriptionOptions = options;
    subscription = { ...subscription, ...update.$set };
    return subscription;
  };
  mongoose.startSession = async () => ({
    withTransaction: async callback => callback(),
    endSession: async () => {},
  });
  return {
    getSubscription: () => subscription,
    getUpdates: () => updates,
    getSubscriptionUpserts: () => subscriptionUpserts,
    getSubscriptionFilter: () => subscriptionFilter,
    getSubscriptionOptions: () => subscriptionOptions,
    restore: () => {
      PaymentTransaction.findOne = originals.paymentFindOne;
      PaymentTransaction.updateOne = originals.paymentUpdateOne;
      User.findById = originals.userFindById;
      User.updateOne = originals.userUpdateOne;
      UserSubscription.findOne = originals.subscriptionFindOne;
      UserSubscription.findOneAndUpdate = originals.subscriptionFindOneAndUpdate;
      mongoose.startSession = originals.startSession;
    },
  };
}

test("monthly entitlement is active for 30 days and denied at expiry", async () => {
  const start = new Date("2026-01-01T00:00:00.000Z");
  const end = addAccessPeriod(start, "monthly");
  assert.equal(end.toISOString(), "2026-01-31T00:00:00.000Z");
  const originalFindOne = UserSubscription.findOne;
  UserSubscription.findOne = query => ({ lean: async () => query.currentPeriodEnd.$gt >= end ? null : ({ plan: "Plus", provider: "bachs", status: "active", currentPeriodEnd: end }) });
  try {
    assert.equal((await getEntitlement(userId, new Date("2026-01-30T23:59:59.999Z"))).plan, "Plus");
    assert.equal((await getEntitlement(userId, end)).plan, "Free");
  } finally { UserSubscription.findOne = originalFindOne; }
});

test("non-renewing and attention subscriptions grant access before expiry", async () => {
  const originalFindOne = UserSubscription.findOne;
  const end = new Date("2026-02-01T00:00:00.000Z");
  try {
    for (const status of ["non_renewing", "attention"]) {
      UserSubscription.findOne = query => {
        assert.deepEqual(query.status, { $in: ["active", "non_renewing", "attention"] });
        assert.deepEqual(query.currentPeriodEnd, { $gt: new Date("2026-01-31T00:00:00.000Z") });
        return { lean: async () => ({ plan: "Pro", provider: "bachs", status, currentPeriodEnd: end }) };
      };
      assert.equal((await getEntitlement(userId, new Date("2026-01-31T00:00:00.000Z"))).plan, "Pro");
    }
  } finally { UserSubscription.findOne = originalFindOne; }
});

test("yearly entitlement is active for 365 days and denied at expiry", async () => {
  const start = new Date("2026-01-01T00:00:00.000Z");
  const end = addAccessPeriod(start, "yearly");
  assert.equal(end.toISOString(), "2027-01-01T00:00:00.000Z");
  const originalFindOne = UserSubscription.findOne;
  UserSubscription.findOne = query => ({ lean: async () => query.currentPeriodEnd.$gt >= end ? null : ({ plan: "Pro", provider: "bachs", status: "active", currentPeriodEnd: end }) });
  try {
    assert.equal((await getEntitlement(userId, new Date("2026-12-31T23:59:59.999Z"))).plan, "Pro");
    assert.equal((await getEntitlement(userId, end)).plan, "Free");
  } finally { UserSubscription.findOne = originalFindOne; }
});

test("activation creates a monthly subscription and re-subscription after expiry starts at payment time", async () => {
  const payment = makePayment();
  const mocks = installActivationMocks(payment, {
    user: userId,
    plan: "Plus",
    billingInterval: "monthly",
    provider: "bachs",
    status: "expired",
    currentPeriodStart: new Date("2025-12-01T00:00:00.000Z"),
    currentPeriodEnd: new Date("2025-12-31T00:00:00.000Z"),
  });
  try {
    const result = await activateVerifiedPayment(payment, makeCheckout(payment), user);
    assert.equal(result.status, "success");
    assert.equal(mocks.getSubscription().status, "active");
    assert.equal(mocks.getSubscription().currentPeriodStart.toISOString(), "2026-01-01T00:00:00.000Z");
    assert.equal(mocks.getSubscription().currentPeriodEnd.toISOString(), "2026-01-31T00:00:00.000Z");
    assert.deepEqual(mocks.getSubscriptionFilter(), { user: userId });
    assert.ok(mocks.getSubscriptionOptions().session);
  } finally { mocks.restore(); }
});

test("activation upgrades and downgrades the stored subscription plan without changing verification rules", async () => {
  const previous = {
    user: userId, plan: "Plus", billingInterval: "monthly", provider: "bachs", status: "active",
    currentPeriodStart: new Date("2025-12-01T00:00:00.000Z"), currentPeriodEnd: new Date("2026-02-01T00:00:00.000Z"),
  };
  const payment = makePayment({ plan: "Pro", billingInterval: "yearly", providerProductId: "prod_proyearly", amount: "50000.00", amountKobo: 5000000 });
  const checkout = makeCheckout(payment, { products: [{ product_id: "prod_proyearly", quantity: 1, price_type: "fixed", currency: "NGN", unit_amount: "50000.00", line_total: "50000.00" }] });
  const mocks = installActivationMocks(payment, previous);
  try {
    await activateVerifiedPayment(payment, checkout, user);
    assert.equal(mocks.getSubscription().plan, "Pro");
    assert.equal(mocks.getSubscription().billingInterval, "yearly");
    assert.equal(mocks.getSubscription().currentPeriodStart.toISOString(), "2026-02-01T00:00:00.000Z");
    assert.equal(mocks.getSubscription().currentPeriodEnd.toISOString(), "2027-02-01T00:00:00.000Z");

    payment.reference = "FT-lifecycle-downgrade";
    payment.plan = "Plus";
    payment.billingInterval = "monthly";
    payment.providerProductId = "prod_plusmonthly";
    payment.amount = "2500.00";
    payment.amountKobo = 250000;
    payment.status = "pending";
    payment.entitlementAppliedAt = null;
    await activateVerifiedPayment(payment, makeCheckout(payment), user);
    assert.equal(mocks.getSubscription().plan, "Plus");
    assert.equal(mocks.getSubscription().billingInterval, "monthly");
    assert.equal(mocks.getSubscription().currentPeriodStart.toISOString(), "2027-02-01T00:00:00.000Z");
    assert.equal(mocks.getSubscription().currentPeriodEnd.toISOString(), "2027-03-03T00:00:00.000Z");
    assert.deepEqual(mocks.getSubscriptionFilter(), { user: userId });
    assert.ok(mocks.getSubscriptionOptions().session);
  } finally { mocks.restore(); }
});

test("failed and cancelled Bachs checkouts cannot validate for activation", () => {
  const payment = makePayment();
  assert.match(validateVerifiedPayment(payment, makeCheckout(payment, { status: "failed" }), user), /successful payment/);
  assert.match(validateVerifiedPayment(payment, makeCheckout(payment, { status: "cancelled", payment_status: "failed" }), user), /successful payment/);
});

test("duplicate fulfillment returns the existing success without extending the entitlement", async () => {
  const payment = makePayment();
  const mocks = installActivationMocks(payment);
  try {
    const checkout = makeCheckout(payment);
    await activateVerifiedPayment(payment, checkout, user);
    const firstEnd = mocks.getSubscription().currentPeriodEnd.toISOString();
    const result = await activateVerifiedPayment(payment, checkout, user);
    assert.equal(result.status, "success");
    assert.equal(mocks.getSubscription().currentPeriodEnd.toISOString(), firstEnd);
    assert.equal(mocks.getUpdates(), 0);
    assert.equal(mocks.getSubscriptionUpserts(), 1);
  } finally { mocks.restore(); }
});

async function withPaymentServer(run) {
  const app = express();
  app.use(express.json());
  app.use("/api/payments", paymentRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  try { await run(`http://127.0.0.1:${server.address().port}/api/payments`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("failed and cancelled verification leave the existing subscription unchanged", async () => {
  const originalFindOne = PaymentTransaction.findOne;
  const originalUserFindById = User.findById;
  const originalGetCheckoutSession = bachs.getCheckoutSession;
  const originalPaymentSave = PaymentTransaction.prototype.save;
  const originalSubscriptionUpsert = UserSubscription.findOneAndUpdate;
  const payment = makePayment({ status: "pending" });
  let subscriptionWrites = 0;
  User.findById = () => ({ select: () => ({ lean: async () => user }) });
  PaymentTransaction.findOne = () => Promise.resolve(payment);
  PaymentTransaction.prototype.save = async function () {};
  UserSubscription.findOneAndUpdate = async () => { subscriptionWrites += 1; throw new Error("unexpected subscription mutation"); };
  let checkoutState = { status: "cancelled", payment_status: "failed" };
  bachs.getCheckoutSession = async () => ({ checkout_id: payment.providerCheckoutId, ...checkoutState });
  try {
    await withPaymentServer(async base => {
      const token = jwt.sign({ userId }, process.env.JWT_SECRET);
      for (const state of [{ status: "cancelled", payment_status: "failed" }, { status: "completed", payment_status: "failed" }]) {
        checkoutState = state;
        payment.status = "pending";
        const response = await fetch(`${base}/verify/${payment.providerCheckoutId}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
        assert.equal(response.status, 200);
        const body = await response.json();
        assert.equal(body.status, state.status === "cancelled" ? "cancelled" : "pending");
        assert.equal(payment.status, state.status === "cancelled" ? "failed" : "pending");
        assert.equal(subscriptionWrites, 0);
      }
    });
  } finally {
    PaymentTransaction.findOne = originalFindOne;
    User.findById = originalUserFindById;
    bachs.getCheckoutSession = originalGetCheckoutSession;
    PaymentTransaction.prototype.save = originalPaymentSave;
    UserSubscription.findOneAndUpdate = originalSubscriptionUpsert;
  }
});

test("payment verification cannot find or fulfill another user's payment", async () => {
  const originalFindOne = PaymentTransaction.findOne;
  const originalUserFindById = User.findById;
  const payment = makePayment({ user: otherUserId });
  PaymentTransaction.findOne = filter => Promise.resolve(filter.user === otherUserId ? payment : null);
  User.findById = () => ({ select: () => ({ lean: async () => ({ ...user, _id: otherUserId }) }) });
  try {
    await withPaymentServer(async base => {
      const token = jwt.sign({ userId }, process.env.JWT_SECRET);
      const response = await fetch(`${base}/verify/${payment.providerCheckoutId}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), { message: "Payment not found for this account." });
    });
  } finally {
    PaymentTransaction.findOne = originalFindOne;
    User.findById = originalUserFindById;
  }
});

