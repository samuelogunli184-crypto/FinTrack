const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const PaymentTransaction = require("../models/PaymentTransaction");
const UserSubscription = require("../models/UserSubscription");
const BachsWebhookEvent = require("../models/BachsWebhookEvent");
const bachs = require("../services/bachs");
const fulfillment = require("../services/paymentFulfillment");
const { router, signatureIsValid } = require("../routes/paymentRoutes");

process.env.JWT_SECRET = "payment-flow-test-secret";
process.env.BACHS_API_KEY = "sk_sandbox_payment_flow";
process.env.BACHS_API_BASE_URL = "https://sandbox-api.bachs.io";
process.env.BACHS_WEBHOOK_SECRET = "bachs-webhook-test-secret";
process.env.BACHS_SUCCESS_URL = "https://fintrack.example/payment/callback";
process.env.BACHS_CANCEL_URL = "https://fintrack.example/plans";
process.env.BACHS_PRODUCT_PLUS_MONTHLY = "prod_plusmonthly";
process.env.BACHS_PRODUCT_PLUS_YEARLY = "prod_plusyearly";
process.env.BACHS_PRODUCT_PRO_MONTHLY = "prod_promonthly";
process.env.BACHS_PRODUCT_PRO_YEARLY = "prod_proyearly";

const userId = "507f1f77bcf86cd799439031";
const token = jwt.sign({ userId }, process.env.JWT_SECRET);
const paymentReference = "FT-2b08d1b3-5f5e-4e8d-aec0-6a91d919fd92";
const checkoutId = "chk_2N3o4P5q6R7s8T9u";

function makeProduct(id = "prod_plusmonthly", overrides = {}) {
  return {
    id,
    status: "active",
    price: { price_type: "fixed", currency: "NGN", amount: "2500.00" },
    billing_cycle: null,
    trial_period: null,
    ...overrides,
  };
}

function makeCheckout(overrides = {}) {
  return {
    checkout_id: checkoutId,
    status: "completed",
    payment_status: "succeeded",
    recurring: null,
    amount: "2500.00",
    currency: "NGN",
    billing_currency: "NGN",
    reference: paymentReference,
    session_mode: "CART",
    charge: { payment_id: "pay_test_123", status: "succeeded", billing_reason: "purchase", amount: "2500.00", currency: "NGN", created_at: "2026-10-01T12:00:00.000Z" },
    customer: { email: "user@example.com" },
    customer_details: null,
    products: [{ product_id: "prod_plusmonthly", product_name: "Plus Monthly", quantity: 1, unit_amount: "2500.00", currency: "NGN", price_type: "fixed", line_total: "2500.00" }],
    metadata: { userId, plan: "Plus", billingInterval: "monthly" },
    completed_at: "2026-10-01T12:00:00.000Z",
    ...overrides,
  };
}

async function withServer(run) {
  const app = express();
  app.use(express.json({
    verify: (req, _res, buffer) => {
      if (req.path === "/api/payments/webhook") req.rawBody = Buffer.from(buffer);
    },
  }));
  app.use("/api/payments", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  try { await run(`http://127.0.0.1:${server.address().port}/api/payments`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

function installFulfillmentMocks(payment) {
  const originals = {
    userFindById: User.findById,
    userUpdateOne: User.updateOne,
    paymentFindOne: PaymentTransaction.findOne,
    paymentUpdateOne: PaymentTransaction.updateOne,
    subscriptionFindOne: UserSubscription.findOne,
    subscriptionFindOneAndUpdate: UserSubscription.findOneAndUpdate,
    startSession: mongoose.startSession,
  };
  let subscription = null;
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: userId, email: "user@example.com", name: "FinTrack User", accountStatus: "active" }) }) });
  User.updateOne = async () => ({});
  PaymentTransaction.updateOne = async () => ({});
  PaymentTransaction.findOne = filter => {
    if (filter.user || filter.provider) return Promise.resolve(payment);
    return {
      lean: async () => ({ ...payment }),
      session: async () => payment,
    };
  };
  UserSubscription.findOne = () => ({
    lean: async () => subscription,
    session: async () => subscription,
  });
  UserSubscription.findOneAndUpdate = async (_filter, update) => {
    subscription = { ...update.$set };
    return subscription;
  };
  mongoose.startSession = async () => ({ withTransaction: async callback => callback(), endSession: async () => {} });
  return () => {
    User.findById = originals.userFindById;
    User.updateOne = originals.userUpdateOne;
    PaymentTransaction.findOne = originals.paymentFindOne;
    PaymentTransaction.updateOne = originals.paymentUpdateOne;
    UserSubscription.findOne = originals.subscriptionFindOne;
    UserSubscription.findOneAndUpdate = originals.subscriptionFindOneAndUpdate;
    mongoose.startSession = originals.startSession;
  };
}

test("Bachs checkout validates one-time NGN products and sends a fixed-price checkout request", async () => {
  const originalFetch = global.fetch;
  const calls = [];
  assert.equal(bachs.isPublicHttpsUrl("https://fintrack.netlify.app/payment/callback"), true);
  assert.equal(bachs.isPublicHttpsUrl("http://localhost:5173/payment/callback"), false);
  assert.equal(bachs.isPublicHttpsUrl("https://192.168.1.5/payment/callback"), false);
  global.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/v1/products/prod_plusmonthly")) return new Response(JSON.stringify(makeProduct()), { status: 200 });
    assert.equal(String(url), "https://sandbox-api.bachs.io/v1/checkout-sessions");
    const body = JSON.parse(options.body);
    assert.deepEqual(body.product_cart, [{ product_id: "prod_plusmonthly", quantity: 1 }]);
    assert.equal(body.billing_currency, "NGN");
    assert.equal(body.reference, paymentReference);
    assert.deepEqual(body.customer, { email: "user@example.com", name: "FinTrack User" });
    assert.equal(body.metadata.userId, userId);
    assert.equal(Object.hasOwn(body, "pricing"), false);
    assert.equal(options.headers.Authorization, `Bearer ${process.env.BACHS_API_KEY}`);
    assert.equal(options.headers["Idempotency-Key"], paymentReference);
    return new Response(JSON.stringify({ checkout_id: checkoutId, checkout_url: "https://sandbox-checkout.bachs.io/c/example", status: "open", reference: paymentReference }), { status: 201 });
  };

  try {
    const selected = await bachs.verifyProduct("Plus", "monthly");
    assert.deepEqual(selected, { productId: "prod_plusmonthly", amount: "2500.00" });
    const checkout = await bachs.createCheckoutSession({
      ...selected, email: "user@example.com", name: "FinTrack User", reference: paymentReference, userId, plan: "Plus", billingInterval: "monthly",
    });
    assert.equal(checkout.checkout_url, "https://sandbox-checkout.bachs.io/c/example");
    assert.equal(calls.length, 2);
  } finally { global.fetch = originalFetch; }
});

test("Bachs checkout URL validation is environment-aware", () => {
  const sandbox = bachs.parseCheckoutUrl("https://sandbox-checkout.bachs.io/c/test-token", bachs.SANDBOX_CHECKOUT_HOST);
  assert.equal(sandbox.hostname, "sandbox-checkout.bachs.io");
  assert.equal(sandbox.pathname, "/c/test-token");

  const live = bachs.parseCheckoutUrl("https://checkout.bachs.io/c/test-token", bachs.PRODUCTION_CHECKOUT_HOST);
  assert.equal(live.hostname, "checkout.bachs.io");
  assert.equal(live.pathname, "/c/test-token");
});

test("Bachs checkout URL validation rejects cross-environment, HTTP, external, invalid, and ported URLs", () => {
  const sandbox = bachs.SANDBOX_CHECKOUT_HOST;
  const live = bachs.PRODUCTION_CHECKOUT_HOST;
  assert.equal(bachs.parseCheckoutUrl("https://checkout.bachs.io/c/test-token", sandbox), null);
  assert.equal(bachs.parseCheckoutUrl("https://sandbox-checkout.bachs.io/c/test-token", live), null);
  assert.equal(bachs.parseCheckoutUrl("http://sandbox-checkout.bachs.io/c/test-token", sandbox), null);
  assert.equal(bachs.parseCheckoutUrl("https://example.com/c/test-token", sandbox), null);
  assert.equal(bachs.parseCheckoutUrl("https://sandbox-checkout.bachs.io/checkout/test-token", sandbox), null);
  assert.equal(bachs.parseCheckoutUrl("https://sandbox-checkout.bachs.io/c/", sandbox), null);
  assert.equal(bachs.parseCheckoutUrl("https://sandbox-checkout.bachs.io:8443/c/test-token", sandbox), null);
});

test("Bachs product validation rejects recurring, mispriced, or non-NGN products", async () => {
  const originalFetch = global.fetch;
  let product = makeProduct("prod_plusmonthly", { billing_cycle: { interval: "month", frequency: 1 } });
  global.fetch = async () => new Response(JSON.stringify(product), { status: 200 });
  try {
    await assert.rejects(bachs.verifyProduct("Plus", "monthly"), error => error.status === 503);
    product = makeProduct("prod_plusmonthly", { price: { price_type: "fixed", currency: "USD", amount: "2500.00" } });
    await assert.rejects(bachs.verifyProduct("Plus", "monthly"), error => error.status === 503);
  } finally { global.fetch = originalFetch; }
});

test("Bachs signature verification checks raw bytes, rotation signatures, and timestamp tolerance", () => {
  const rawBody = Buffer.from('{"id":"evt_test","type":"checkout.completed"}');
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto.createHmac("sha256", process.env.BACHS_WEBHOOK_SECRET).update(`${timestamp}.`).update(rawBody).digest("hex");
  const header = `t=${timestamp},v1=${"0".repeat(64)},v1=${signature}`;
  assert.equal(signatureIsValid(rawBody, header), true);
  assert.equal(signatureIsValid(Buffer.from(`${rawBody} `), header), false);
  assert.equal(signatureIsValid(rawBody, `t=${timestamp - 301},v1=${signature}`), false);
  assert.equal(signatureIsValid(rawBody, `t=${timestamp},v1=invalid`), false);
});

test("verified Bachs checkouts must match the one-time product, account, reference, plan, and NGN amount", () => {
  const payment = {
    user: userId,
    reference: paymentReference,
    providerCheckoutId: checkoutId,
    providerProductId: "prod_plusmonthly",
    amount: "2500.00",
    amountKobo: 250000,
    plan: "Plus",
    billingInterval: "monthly",
  };
  const user = { email: "user@example.com" };
  const checkout = makeCheckout();
  assert.equal(fulfillment.validateVerifiedPayment(payment, checkout, user), "");
  assert.match(fulfillment.validateVerifiedPayment(payment, makeCheckout({ recurring: { interval: "month" } }), user), /one-time/);
  assert.match(fulfillment.validateVerifiedPayment(payment, makeCheckout({ amount: "1.00" }), user), /amount or currency/);
  assert.match(fulfillment.validateVerifiedPayment(payment, makeCheckout({ customer: { email: "other@example.com" } }), user), /customer/);
  assert.equal(fulfillment.addAccessPeriod(new Date("2026-10-01T12:00:00.000Z"), "monthly").toISOString(), "2026-10-31T12:00:00.000Z");
  assert.equal(fulfillment.addAccessPeriod(new Date("2026-10-01T12:00:00.000Z"), "yearly").toISOString(), "2027-10-01T12:00:00.000Z");
});

test("authenticated checkout initialization persists the Bachs order before returning its URL", async () => {
  const originalFetch = global.fetch;
  const originalUserFindById = User.findById;
  const originalCreate = PaymentTransaction.create;
  let persisted;
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: userId, email: "user@example.com", name: "FinTrack User", accountStatus: "active" }) }) });
  PaymentTransaction.create = async value => {
    persisted = { ...value, save: async function () {} };
    return persisted;
  };
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    if (String(url).endsWith("/v1/products/prod_plusmonthly")) return new Response(JSON.stringify(makeProduct()), { status: 200 });
    assert.equal(String(url), "https://sandbox-api.bachs.io/v1/checkout-sessions");
    return new Response(JSON.stringify({ checkout_id: checkoutId, checkout_url: "https://sandbox-checkout.bachs.io/c/example", status: "open", reference: JSON.parse(options.body).reference }), { status: 201 });
  };

  try {
    await withServer(async base => {
      const response = await fetch(`${base}/initialize`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ plan: "Plus", billingInterval: "monthly" }),
      });
      assert.equal(response.status, 201);
      const result = await response.json();
       assert.equal(result.checkoutUrl, "https://sandbox-checkout.bachs.io/c/example");
      assert.equal(result.amount, "2500.00");
      assert.equal(persisted.provider, "bachs");
      assert.equal(persisted.providerProductId, "prod_plusmonthly");
      assert.equal(persisted.amountKobo, 250000);
      assert.equal(persisted.status, "pending");
      assert.equal(persisted.providerCheckoutId, checkoutId);
    });
  } finally {
    global.fetch = originalFetch;
    User.findById = originalUserFindById;
    PaymentTransaction.create = originalCreate;
  }
});

test("authenticated verification activates a subscription only after Bachs confirms the checkout", async () => {
  const originalFetch = global.fetch;
  const payment = {
    _id: "payment-id",
    user: userId,
    reference: paymentReference,
    provider: "bachs",
    providerCheckoutId: checkoutId,
    providerProductId: "prod_plusmonthly",
    amount: "2500.00",
    amountKobo: 250000,
    currency: "NGN",
    plan: "Plus",
    billingInterval: "monthly",
    status: "pending",
    save: async function () {},
  };
  const restore = installFulfillmentMocks(payment);
  let providerCalls = 0;
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    providerCalls += 1;
    assert.equal(String(url), `https://sandbox-api.bachs.io/v1/checkout-sessions/${checkoutId}`);
    return new Response(JSON.stringify(makeCheckout()), { status: 200 });
  };

  try {
    await withServer(async base => {
      const response = await fetch(`${base}/verify/${checkoutId}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.status, "success");
      assert.equal(result.payment.amount, "2500.00");
      assert.equal(payment.status, "success");
      assert.equal(providerCalls, 1);
    });
  } finally {
    global.fetch = originalFetch;
    restore();
  }
});

test("verification accepts the hosted checkout URL token, API checkout ID, and payment reference only for the owning user", async () => {
  const originalFetch = global.fetch;
  const originalFindOne = PaymentTransaction.findOne;
  const payment = {
    _id: "payment-id",
    user: userId,
    reference: paymentReference,
    provider: "bachs",
    providerCheckoutId: checkoutId,
    checkoutUrl: "https://sandbox-checkout.bachs.io/c/RYuvkP8hI_WCwRc",
    providerProductId: "prod_plusmonthly",
    amount: "2500.00",
    amountKobo: 250000,
    currency: "NGN",
    billingInterval: "monthly",
    plan: "Plus",
    status: "pending",
    entitlementAppliedAt: null,
    save: async function () {},
  };
  const restore = installFulfillmentMocks(payment);
  const identifiers = ["RYuvkP8hI_WCwRc", checkoutId, paymentReference];
  let observedFilter;
  PaymentTransaction.findOne = filter => {
    if (filter.user) {
      observedFilter = filter;
      if (filter.user !== userId) return Promise.resolve(null);
      const matches = filter.$or.some(condition => {
        if (condition.reference) return condition.reference === paymentReference;
        if (condition.providerCheckoutId) return condition.providerCheckoutId === checkoutId;
        return condition.checkoutUrl?.$regex?.test(payment.checkoutUrl);
      });
      return Promise.resolve(matches ? payment : null);
    }
    return { lean: async () => ({ ...payment }), session: async () => payment };
  };
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    assert.equal(String(url), `https://sandbox-api.bachs.io/v1/checkout-sessions/${checkoutId}`);
    return new Response(JSON.stringify(makeCheckout()), { status: 200 });
  };

  try {
    await withServer(async base => {
      for (const identifier of identifiers) {
        payment.status = "pending";
        payment.entitlementAppliedAt = null;
        const response = await fetch(`${base}/verify/${encodeURIComponent(identifier)}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
        assert.equal(response.status, 200);
        assert.equal((await response.json()).status, "success");
      }
      assert.equal(observedFilter.user, userId);
      assert.equal(observedFilter.$or.length, 3);

      payment.status = "pending";
      const unknown = await fetch(`${base}/verify/unknown-token`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
      assert.equal(unknown.status, 404);

      payment.status = "pending";
      const otherUserToken = jwt.sign({ userId: "507f1f77bcf86cd799439032" }, process.env.JWT_SECRET);
      const otherUser = await fetch(`${base}/verify/RYuvkP8hI_WCwRc`, { method: "POST", headers: { authorization: `Bearer ${otherUserToken}` } });
      assert.equal(otherUser.status, 404);
    });
  } finally {
    global.fetch = originalFetch;
    PaymentTransaction.findOne = originalFindOne;
    restore();
  }
});

test("expired Bachs checkout remains pending to allow a late bank-transfer confirmation", async () => {
  const originalFetch = global.fetch;
  const originalUserFindById = User.findById;
  const originalFindOne = PaymentTransaction.findOne;
  const payment = {
    user: userId,
    reference: paymentReference,
    provider: "bachs",
    providerCheckoutId: checkoutId,
    status: "pending",
    failureReason: "",
  };
  User.findById = () => ({ select: () => ({ lean: async () => ({ email: "user@example.com", accountStatus: "active" }) }) });
  PaymentTransaction.findOne = () => Promise.resolve(payment);
  let checkoutState = { status: "expired", payment_status: null };
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    return new Response(JSON.stringify({ checkout_id: checkoutId, ...checkoutState }), { status: 200 });
  };

  try {
    await withServer(async base => {
      const expired = await fetch(`${base}/verify/${checkoutId}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
      assert.equal(expired.status, 200);
      assert.equal((await expired.json()).status, "pending");
      assert.equal(payment.status, "pending");

      checkoutState = { status: "open", payment_status: "failed" };
      const retryableFailure = await fetch(`${base}/verify/${checkoutId}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
      assert.equal(retryableFailure.status, 200);
      assert.equal((await retryableFailure.json()).status, "pending");
      assert.equal(payment.status, "pending");
    });
  } finally {
    global.fetch = originalFetch;
    User.findById = originalUserFindById;
    PaymentTransaction.findOne = originalFindOne;
  }
});

test("Bachs webhooks fulfill once and deduplicate by event ID", async () => {
  const originalFetch = global.fetch;
  const originalEventExists = BachsWebhookEvent.exists;
  const originalEventCreate = BachsWebhookEvent.create;
  const payment = {
    _id: "payment-id",
    user: userId,
    reference: paymentReference,
    provider: "bachs",
    providerCheckoutId: checkoutId,
    providerProductId: "prod_plusmonthly",
    amount: "2500.00",
    amountKobo: 250000,
    currency: "NGN",
    plan: "Plus",
    billingInterval: "monthly",
    status: "pending",
    save: async function () {},
  };
  const restore = installFulfillmentMocks(payment);
  const receipts = new Set();
  let fetchCount = 0;
  BachsWebhookEvent.exists = async ({ eventId }) => receipts.has(eventId);
  BachsWebhookEvent.create = async record => {
    if (receipts.has(record.eventId)) throw Object.assign(new Error("Duplicate"), { code: 11000 });
    receipts.add(record.eventId);
  };
  global.fetch = async (url, options) => {
    if (String(url).startsWith("http://127.0.0.1:")) return originalFetch(url, options);
    fetchCount += 1;
    assert.equal(String(url), `https://sandbox-api.bachs.io/v1/checkout-sessions/${checkoutId}`);
    return new Response(JSON.stringify(makeCheckout()), { status: 200 });
  };

  try {
    await withServer(async base => {
      const event = {
        id: "evt_3ab4e0d5d27445cf8a52ab3d8cb8f0b1",
        type: "checkout.completed",
        data: { checkout_id: checkoutId, status: "completed", mode: "payment", payment_status: "paid", amount: "2500.00", currency: "NGN", reference: paymentReference },
      };
      const rawBody = JSON.stringify(event);
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = crypto.createHmac("sha256", process.env.BACHS_WEBHOOK_SECRET).update(`${timestamp}.${rawBody}`).digest("hex");
      const headers = { "content-type": "application/json", "x-bachs-signature-v2": `t=${timestamp},v1=${signature}` };
      const first = await fetch(`${base}/webhook`, { method: "POST", headers, body: rawBody });
      assert.equal(first.status, 200);
      assert.equal((await first.json()).outcome, "fulfilled");
      assert.equal(payment.status, "success");
      const collectionEvent = {
        id: "evt_72f809ef0c724a98952ab3d8cb8f0b2",
        type: "collection.succeeded",
        data: { checkout_id: checkoutId, status: "SUCCEEDED", amount: "2500.00", currency: "NGN", reference: paymentReference },
      };
      const collectionRawBody = JSON.stringify(collectionEvent);
      const collectionSignature = crypto.createHmac("sha256", process.env.BACHS_WEBHOOK_SECRET).update(`${timestamp}.${collectionRawBody}`).digest("hex");
      const collection = await fetch(`${base}/webhook`, {
        method: "POST",
        headers: { ...headers, "x-bachs-signature-v2": `t=${timestamp},v1=${collectionSignature}` },
        body: collectionRawBody,
      });
      assert.equal(collection.status, 200);
      assert.equal((await collection.json()).outcome, "fulfilled");
      assert.equal(fetchCount, 1);
      assert.equal(receipts.size, 2);
      const duplicate = await fetch(`${base}/webhook`, { method: "POST", headers, body: rawBody });
      assert.equal(duplicate.status, 200);
      assert.equal((await duplicate.json()).outcome, "duplicate");
      assert.equal(fetchCount, 1);
      assert.equal(receipts.size, 2);
    });
  } finally {
    global.fetch = originalFetch;
    BachsWebhookEvent.exists = originalEventExists;
    BachsWebhookEvent.create = originalEventCreate;
    restore();
  }
});
