const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const Transaction = require("../models/Transaction");
const ActivityEvent = require("../models/ActivityEvent");
const PaymentTransaction = require("../models/PaymentTransaction");
const UserSubscription = require("../models/UserSubscription");
const AdminSession = require("../models/AdminSession");
const { hashSessionId } = require("../config/adminSession");

process.env.JWT_SECRET = "admin-endpoints-test-secret";
process.env.ADMIN_JWT_SECRET = "admin-endpoints-admin-secret";
const router = require("../routes/adminRoutes");
const adminId = "507f1f77bcf86cd799439011";
const app = express();
app.use(express.json());
app.use("/api/admin", router);
const adminSessionId = "admin-test-session";
const adminToken = jwt.sign({ userId: adminId, scope: "admin", sid: adminSessionId }, process.env.ADMIN_JWT_SECRET);
const userToken = jwt.sign({ userId: adminId, scope: "user" }, process.env.ADMIN_JWT_SECRET);

async function withServer(run, overrides = {}) {
  const original = User.findById;
  const originalAggregate = User.aggregate;
  const originalExists = User.exists;
  const originalAuditCreate = AuditLog.create;
  const originalUserDelete = User.deleteOne;
  const originalTransactionsDelete = Transaction.deleteMany;
  const originalEventsDelete = ActivityEvent.deleteMany;
  const originalPaymentAggregate = PaymentTransaction.aggregate;
  const originalPaymentCount = PaymentTransaction.countDocuments;
  const originalPaymentFind = PaymentTransaction.find;
  const originalSubscriptionAggregate = UserSubscription.aggregate;
  const originalStartSession = mongoose.startSession;
  const originalAdminSessionFind = AdminSession.findOne;
  const originalAdminSessionUpdate = AdminSession.updateOne;
  const admin = overrides.admin || { _id: adminId, role: "admin", accountStatus: "active", name: "Admin User", email: "admin@example.com", password: bcrypt.hashSync("current-password", 4), select() { return this; }, async lean() { return { _id: this._id, role: this.role, accountStatus: this.accountStatus }; }, async save() { this.password = await bcrypt.hash(this.password, 4); } };
  User.findById = overrides.findById || (() => admin);
  User.aggregate = overrides.aggregate || originalAggregate;
  User.exists = overrides.exists || (async () => null);
  AuditLog.create = overrides.auditCreate || (async () => ({}));
  if (overrides.userDelete) User.deleteOne = overrides.userDelete;
  if (overrides.transactionDelete) Transaction.deleteMany = overrides.transactionDelete;
  if (overrides.activityDelete) ActivityEvent.deleteMany = overrides.activityDelete;
  PaymentTransaction.aggregate = overrides.paymentAggregate || originalPaymentAggregate;
  PaymentTransaction.countDocuments = overrides.paymentCount || originalPaymentCount;
  PaymentTransaction.find = overrides.paymentFind || originalPaymentFind;
  UserSubscription.aggregate = overrides.subscriptionAggregate || originalSubscriptionAggregate;
  AdminSession.findOne = () => ({ lean: async () => ({ _id: "test-session", user: adminId, sessionHash: hashSessionId(adminSessionId), expiresAt: new Date(Date.now() + 7200000), revokedAt: null }) });
  AdminSession.updateOne = async () => ({});
  if (overrides.startSession) mongoose.startSession = overrides.startSession;
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  try { await run(`http://127.0.0.1:${server.address().port}/api/admin`); }
  finally {
    User.findById = original; User.aggregate = originalAggregate; User.exists = originalExists; AuditLog.create = originalAuditCreate;
    User.deleteOne = originalUserDelete; Transaction.deleteMany = originalTransactionsDelete;
    ActivityEvent.deleteMany = originalEventsDelete; mongoose.startSession = originalStartSession;
    PaymentTransaction.aggregate = originalPaymentAggregate; PaymentTransaction.countDocuments = originalPaymentCount;
    PaymentTransaction.find = originalPaymentFind; UserSubscription.aggregate = originalSubscriptionAggregate;
    AdminSession.findOne = originalAdminSessionFind; AdminSession.updateOne = originalAdminSessionUpdate;
    await new Promise(resolve => server.close(resolve));
  }
}

test("ordinary user sessions cannot access admin profile or deletion endpoints", async () => {
  await withServer(async base => {
    const profile = await fetch(`${base}/profile`, { method: "PUT", headers: { origin: "http://localhost:5173", cookie: `admin_session=${userToken}`, "content-type": "application/json" }, body: JSON.stringify({ name: "Someone Else", email: "other@example.com" }) });
    const deletion = await fetch(`${base}/users/507f1f77bcf86cd799439012`, { method: "DELETE", headers: { origin: "http://localhost:5173", cookie: `admin_session=${userToken}` } });
    const subscriptionData = await fetch(`${base}/users`, { headers: { cookie: `admin_session=${userToken}` } });
    const payments = await fetch(`${base}/payments`, { headers: { cookie: `admin_session=${userToken}` } });
    const analytics = await fetch(`${base}/analytics`, { headers: { cookie: `admin_session=${userToken}` } });
    const audit = await fetch(`${base}/audit`, { headers: { cookie: `admin_session=${userToken}` } });
    assert.equal(profile.status, 403);
    assert.equal(deletion.status, 403);
    assert.equal(subscriptionData.status, 403);
    assert.equal(payments.status, 403);
    assert.equal(analytics.status, 403);
    assert.equal(audit.status, 403);
  });
});

test("admin state-changing requests require the trusted origin", async () => {
  await withServer(async base => {
    const missing = await fetch(`${base}/logout`, { method: "POST" });
    const untrusted = await fetch(`${base}/logout`, { method: "POST", headers: { origin: "https://evil.example" } });
    const trusted = await fetch(`${base}/logout`, { method: "POST", headers: { origin: "http://localhost:5173" } });
    assert.equal(missing.status, 403);
    assert.equal(untrusted.status, 403);
    assert.equal(trusted.status, 200);
  });
});

test("admin login rejects untrusted origins before credential processing", async () => {
  await withServer(async base => {
    const response = await fetch(`${base}/login`, { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ email: "admin@example.com", password: "current-password" }) });
    assert.equal(response.status, 403);
  });
});

test("admin user reporting separates account role from verified subscription and excludes expired access", async () => {
  const now = Date.now();
  const records = [
    { _id: "507f1f77bcf86cd799439021", name: "Plus Customer", email: "plus@example.com", role: "user", accountStatus: "active", createdAt: new Date(), currentPlan: "Plus", subscription: { plan: "Plus", status: "active", billingInterval: "yearly", currentPeriodStart: new Date(now - 1000), currentPeriodEnd: new Date(now + 86400000) } },
    { _id: "507f1f77bcf86cd799439022", name: "Expired Customer", email: "expired@example.com", role: "user", accountStatus: "active", createdAt: new Date(), currentPlan: "Free", subscription: { plan: "Pro", status: "active", billingInterval: "monthly", currentPeriodStart: new Date(now - 4000000), currentPeriodEnd: new Date(now - 1000) } },
  ];
  await withServer(async base => {
    const response = await fetch(`${base}/users?plan=Plus`, { headers: { cookie: `admin_session=${adminToken}` } });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.total, 1);
    assert.equal(body.users[0].role, "user");
    assert.equal(body.users[0].plan, "Plus");
    assert.equal(body.users[0].subscriptionStatus, "active");
    assert.equal(body.users[0].billingInterval, "yearly");
    assert.equal(body.users[0].currentPeriodEnd, records[0].subscription.currentPeriodEnd.toISOString());
  }, { aggregate: async pipeline => {
    assert.ok(pipeline.some(stage => stage.$lookup?.from === "usersubscriptions"));
    assert.ok(pipeline.some(stage => stage.$match?.currentPlan === "Plus"));
    return [{ users: records.slice(0, 1), total: [{ count: 1 }] }];
  } });
});

test("revenue endpoint totals only fulfilled NGN payments and separates plans", async () => {
  await withServer(async base => {
    const response = await fetch(`${base}/revenue`, { headers: { cookie: `admin_session=${adminToken}` } });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.available, true);
    assert.equal(body.currency, "NGN");
    assert.equal(body.grossKobo, 750000);
    assert.equal(body.successfulPayments, 3);
    assert.equal(body.byPlan.Plus.amountKobo, 250000);
    assert.equal(body.byPlan.Pro.amountKobo, 500000);
    assert.equal(body.attempts.total, 4);
    assert.deepEqual(body.attempts.statuses, { initializing: 0, pending: 1, success: 2, failed: 1, review: 0 });
    assert.equal(body.refunds.available, false);
    assert.equal(body.settlement.available, false);
  }, {
    paymentAggregate: async pipeline => {
      const match = pipeline[0].$match;
      if (pipeline.some(stage => stage.$group?._id === "$plan")) {
        assert.equal(match.status, "success"); assert.equal(match.currency, "NGN"); assert.ok(match.entitlementAppliedAt);
        return [{ _id: "Plus", amountKobo: 250000, count: 1, customers: ["u1"] }, { _id: "Pro", amountKobo: 500000, count: 2, customers: ["u2", "u3"] }];
      }
      if (pipeline.some(stage => stage.$group?._id?.$dateTrunc)) { assert.equal(match.currency, "NGN"); return [{ _id: new Date("2026-10-01T00:00:00Z"), amountKobo: 750000, count: 3 }]; }
      if (pipeline.some(stage => stage.$group?._id === null)) { assert.equal(match.currency, "NGN"); return [{ amountKobo: 500000 }]; }
      return [{ _id: "pending", count: 1 }, { _id: "success", count: 2 }, { _id: "failed", count: 1 }];
    },
    paymentCount: async () => 4,
  });
});

test("payment and subscription report filters validate input before database access", async () => {
  await withServer(async base => {
    const headers = { cookie: `admin_session=${adminToken}` };
    const invalidPayment = await fetch(`${base}/payments?days=99999&status=refunded`, { headers });
    const invalidSubscription = await fetch(`${base}/subscriptions?page=0&plan=Enterprise`, { headers });
    assert.equal(invalidPayment.status, 400);
    assert.equal(invalidSubscription.status, 400);
  });
});

test("payment report paginates safe customer and provider payment fields", async () => {
  let filterSeen;
  await withServer(async base => {
    const response = await fetch(`${base}/payments?plan=Plus&status=success&days=30`, { headers: { cookie: `admin_session=${adminToken}` } });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.total, 1);
    assert.equal(body.payments[0].reference, "FT-test-payment");
    assert.equal(body.payments[0].verified, true);
    assert.equal(body.payments[0].provider, "Bachs");
    assert.equal(body.payments[0].amount, "2500.00");
    assert.equal("analyticsSessionHash" in body.payments[0], false);
  }, {
    paymentFind: filter => {
      filterSeen = filter;
      return { sort() { return this; }, skip() { return this; }, limit() { return this; }, populate() { return this; }, select() { return this; }, lean: async () => [{ reference: "FT-test-payment", user: { name: "Customer", email: "customer@example.com" }, plan: "Plus", billingInterval: "monthly", amount: "2500.00", amountKobo: 250000, currency: "NGN", provider: "bachs", status: "success", createdAt: new Date(), paidAt: new Date(), entitlementAppliedAt: new Date(), analyticsSessionHash: "private" }] };
    },
    paymentCount: async filter => { assert.deepEqual(filter, filterSeen); return 1; },
  });
  assert.equal(filterSeen.plan, "Plus");
  assert.equal(filterSeen.status, "success");
});

test("subscription report returns current plan totals and subscription status rows", async () => {
  await withServer(async base => {
    const response = await fetch(`${base}/subscriptions?days=30`, { headers: { cookie: `admin_session=${adminToken}` } });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.plans, { Free: 4, Plus: 2, Pro: 1 });
    assert.equal(body.statuses.active, 2);
    assert.equal(body.subscriptions[0].accountEmail, "paid@example.com");
    assert.equal(body.subscriptions[0].status, "active");
  }, {
    aggregate: async pipeline => {
      assert.ok(pipeline.some(stage => stage.$group?._id === "$currentPlan"));
      return [{ _id: "Free", count: 4 }, { _id: "Plus", count: 2 }, { _id: "Pro", count: 1 }];
    },
    subscriptionAggregate: async pipeline => {
      if (pipeline.some(stage => stage.$group?._id === "$reportStatus")) return [{ _id: "active", count: 2 }, { _id: "expired", count: 1 }];
      assert.ok(pipeline.some(stage => stage.$facet));
      return [{ records: [{ plan: "Plus", billingInterval: "monthly", status: "active", currentPeriodEnd: new Date(), createdAt: new Date(), accountName: "Paid Customer", accountEmail: "paid@example.com" }], total: [{ count: 1 }] }];
    },
  });
});

test("admin deletion validates IDs and prevents self-deletion", async () => {
  await withServer(async base => {
    const headers = { cookie: `admin_session=${adminToken}` };
    headers.origin = "http://localhost:5173";
    const invalid = await fetch(`${base}/users/not-an-id`, { method: "DELETE", headers });
    const self = await fetch(`${base}/users/${adminId}`, { method: "DELETE", headers });
    assert.equal(invalid.status, 400);
    assert.equal(self.status, 403);
  });
});

test("confirmed deletion removes the user and linked records in one transaction", async () => {
  const targetId = "507f1f77bcf86cd799439012";
  const target = { _id: targetId, role: "user", name: "Test User", email: "test@example.com" };
  const effects = [];
  await withServer(async base => {
    const response = await fetch(`${base}/users/${targetId}`, { method: "DELETE", headers: { origin: "http://localhost:5173", cookie: `admin_session=${adminToken}` } });
    assert.equal(response.status, 200);
    assert.match((await response.json()).message, /permanently deleted/);
    assert.deepEqual(effects.map(item => item.action), ["transactions", "activity", "user", "audit"]);
    assert.equal(effects[0].filter.user, targetId);
    assert.equal(effects[1].filter.user, targetId);
    assert.equal(effects[3].records[0].targetId, targetId);
  }, {
    findById: id => {
      if (String(id) === adminId) return { select() { return this; }, async lean() { return { _id: adminId, role: "admin", accountStatus: "active" }; } };
      return { select() { return this; }, session() { return this; }, async lean() { return target; } };
    },
    auditCreate: async records => { effects.push({ action: "audit", records }); },
    userDelete: async () => { effects.push({ action: "user" }); return { deletedCount: 1 }; },
    transactionDelete: async filter => { effects.push({ action: "transactions", filter }); return { deletedCount: 2 }; },
    activityDelete: async filter => { effects.push({ action: "activity", filter }); return { deletedCount: 3 }; },
    startSession: async () => ({ withTransaction: callback => callback(), endSession: async () => {} }),
  });
});

test("protected administrator accounts cannot be removed through user management", async () => {
  const protectedId = "507f1f77bcf86cd799439013";
  const writes = [];
  await withServer(async base => {
    const response = await fetch(`${base}/users/${protectedId}`, { method: "DELETE", headers: { origin: "http://localhost:5173", cookie: `admin_session=${adminToken}` } });
    assert.equal(response.status, 403);
    assert.deepEqual(writes, []);
  }, {
    findById: id => {
      if (String(id) === adminId) return { select() { return this; }, async lean() { return { _id: adminId, role: "admin", accountStatus: "active" }; } };
      return { select() { return this; }, session() { return this; }, async lean() { return { _id: protectedId, role: "admin", name: "Protected Admin" }; } };
    },
    transactionDelete: async () => { writes.push("transactions"); },
    activityDelete: async () => { writes.push("activity"); },
    userDelete: async () => { writes.push("user"); },
    startSession: async () => ({ withTransaction: callback => callback(), endSession: async () => {} }),
  });
});

test("admin profile and password endpoints reject invalid data before changing records", async () => {
  await withServer(async base => {
    const headers = { origin: "http://localhost:5173", cookie: `admin_session=${adminToken}`, "content-type": "application/json" };
    headers.origin = "http://localhost:5173";
    const invalidProfile = await fetch(`${base}/profile`, { method: "PUT", headers, body: JSON.stringify({ name: "A", email: "not-an-email" }) });
    const mismatchedPassword = await fetch(`${base}/password`, { method: "PUT", headers, body: JSON.stringify({ currentPassword: "present", newPassword: "longenoughpassword", confirmPassword: "differentpassword" }) });
    assert.equal(invalidProfile.status, 400);
    assert.equal(mismatchedPassword.status, 400);
  });
});

test("admin can update profile details and duplicate email is rejected", async () => {
  const admin = { _id: adminId, role: "admin", accountStatus: "active", name: "Old Name", email: "old@example.com", select() { return this; }, async lean() { return { _id: this._id, role: this.role, accountStatus: this.accountStatus }; }, async save() {} };
  await withServer(async base => {
    const headers = { origin: "http://localhost:5173", cookie: `admin_session=${adminToken}`, "content-type": "application/json" };
    const updated = await fetch(`${base}/profile`, { method: "PUT", headers, body: JSON.stringify({ name: "Updated Admin", email: "updated@example.com" }) });
    const duplicate = await fetch(`${base}/profile`, { method: "PUT", headers, body: JSON.stringify({ name: "Another Name", email: "taken@example.com" }) });
    assert.equal(updated.status, 200);
    assert.deepEqual((await updated.json()).user, { name: "Updated Admin", email: "updated@example.com" });
    assert.equal(admin.name, "Updated Admin");
    assert.equal(duplicate.status, 409);
    assert.equal(admin.name, "Updated Admin");
  }, { admin, exists: async ({ email }) => email === "taken@example.com" });
});

test("password change verifies the current password and stores a bcrypt hash", async () => {
  const admin = { _id: adminId, role: "admin", accountStatus: "active", name: "Admin User", email: "admin@example.com", password: bcrypt.hashSync("current-password", 4), select() { return this; }, async lean() { return { _id: this._id, role: this.role, accountStatus: this.accountStatus }; }, async save() { this.password = await bcrypt.hash(this.password, 4); } };
  await withServer(async base => {
    const headers = { origin: "http://localhost:5173", cookie: `admin_session=${adminToken}`, "content-type": "application/json" };
    const wrong = await fetch(`${base}/password`, { method: "PUT", headers, body: JSON.stringify({ currentPassword: "incorrect-password", newPassword: "brand-new-password", confirmPassword: "brand-new-password" }) });
    assert.equal(wrong.status, 401);
    assert.equal(await bcrypt.compare("current-password", admin.password), true);
    const changed = await fetch(`${base}/password`, { method: "PUT", headers, body: JSON.stringify({ currentPassword: "current-password", newPassword: "brand-new-password", confirmPassword: "brand-new-password" }) });
    assert.equal(changed.status, 200);
    assert.notEqual(admin.password, "brand-new-password");
    assert.equal(await bcrypt.compare("brand-new-password", admin.password), true);
  }, { admin });
});

