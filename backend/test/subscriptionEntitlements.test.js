const test = require("node:test");
const assert = require("node:assert/strict");
const { PLANS, getEntitlement, transactionQuery } = require("../services/subscriptionEntitlements");
const UserSubscription = require("../models/UserSubscription");

test("the existing Free, Plus, and Pro plan catalog keeps its server-side limits and pricing", () => {
  assert.equal(PLANS.Free.maxAccounts, 1);
  assert.equal(PLANS.Plus.maxAccounts, 3);
  assert.equal(PLANS.Pro.maxAccounts, 7);
  assert.deepEqual(PLANS.Plus.prices, { monthly: 2500, yearly: 25000 });
  assert.deepEqual(PLANS.Pro.prices, { monthly: 5000, yearly: 50000 });
  assert.equal(PLANS.Free.prices.monthly, 0);
});

test("plan selection or legacy plan labels cannot grant paid entitlements", async () => {
  const originalFindOne = UserSubscription.findOne;
  UserSubscription.findOne = query => ({ lean: async () => {
    assert.deepEqual(query.status, { $in: ["active", "non_renewing", "attention"] });
    return null;
  } });
  try {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const entitlement = await getEntitlement("user-1");
    assert.equal(entitlement.plan, "Free");
    assert.equal(entitlement.source, "free");
    assert.equal(entitlement.limits, PLANS.Free);
  }
  } finally { UserSubscription.findOne = originalFindOne; }
});

test("Free transaction access retains its 60-day window", () => {
  const now = new Date("2026-10-12T12:00:00.000Z");
  const query = transactionQuery({ plan: "Free" }, "user-1", now);
  assert.deepEqual(query, {
    user: "user-1",
    date: { $gte: new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000), $lte: now },
  });
});
