const PLANS = Object.freeze({
  Free: { maxAccounts: 1, transactionWindowDays: 60, transactionLimit: null, aiQueriesPerMonth: 3, prices: { monthly: 0, yearly: 0 } },
  Plus: { maxAccounts: 3, transactionWindowDays: null, transactionLimit: 1000, aiQueriesPerMonth: 50, prices: { monthly: 2500, yearly: 25000 } },
  Pro: { maxAccounts: 7, transactionWindowDays: null, transactionLimit: null, aiQueriesPerMonth: Number.parseInt(process.env.PRO_AI_MONTHLY_LIMIT, 10) || 150, prices: { monthly: 5000, yearly: 50000 } },
});
const UserSubscription = require("../models/UserSubscription");

// A plan selection or legacy User.plan label is not payment evidence. Only an
// active subscription with a server-verified, unexpired period grants access.
async function getEntitlement(userId, now = new Date()) {
  const subscription = await UserSubscription.findOne({
    user: userId,
    status: { $in: ["active", "non_renewing", "attention"] },
    currentPeriodEnd: { $gt: now },
  }).lean();
  const plan = subscription?.plan || "Free";
  return { plan, limits: PLANS[plan] || PLANS.Free, source: subscription?.provider || (subscription ? "verified_subscription" : "free"), currentPeriodEnd: subscription?.currentPeriodEnd || null };
}

function transactionQuery(entitlement, userId, now = new Date()) {
  const query = { user: userId };
  if (entitlement.plan === "Free") query.date = { $gte: new Date(new Date(now).getTime() - 60 * 24 * 60 * 60 * 1000), $lte: new Date(now) };
  return query;
}

module.exports = { PLANS, getEntitlement, transactionQuery };
