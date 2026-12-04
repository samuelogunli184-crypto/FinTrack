const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Transaction = require("../models/Transaction");
const ActivityEvent = require("../models/ActivityEvent");
const AuditLog = require("../models/AuditLog");
const UserSubscription = require("../models/UserSubscription");
const PaymentTransaction = require("../models/PaymentTransaction");
const SiteAnalyticsEvent = require("../models/SiteAnalyticsEvent");
const adminMiddleware = require("../middleware/adminMiddleware");
const { getAdminJwtSecret } = require("../config/authSecrets");
const { ADMIN_SESSION_COOKIE, ADMIN_COOKIE_OPTIONS, createAdminToken } = require("../config/adminSession");
const AdminSession = require("../models/AdminSession");

const router = express.Router();
const COOKIE_OPTIONS = ADMIN_COOKIE_OPTIONS;
const TRUSTED_ADMIN_ORIGIN = "https://fintrackbeta.netlify.app";
const loginAttempts = new Map();
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("not-a-real-account-password", 10);
const CUSTOMER_ROLES = [{ role: "user" }, { role: { $exists: false } }, { role: null }];
const ENTITLED_SUBSCRIPTION_STATUSES = ["active", "non_renewing", "attention"];

function requireTrustedOrigin(req, res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  const origin = req.get("origin");
  const allowedOrigins = new Set([TRUSTED_ADMIN_ORIGIN, "http://localhost:5173", process.env.CLIENT_ORIGIN, process.env.FRONTEND_URL].filter(Boolean));
  if (!origin || !allowedOrigins.has(origin)) {
    return res.status(403).json({ message: "Request origin is not trusted." });
  }
  next();
}

router.use(requireTrustedOrigin);

function reportRange(query, fallbackDays = 30) {
  const parsedDays = query.days === undefined ? fallbackDays : Number(query.days);
  if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650) return null;
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - parsedDays + 1);
  start.setUTCHours(0, 0, 0, 0);
  return { days: parsedDays, start, end };
}

function reportPagination(query, defaultLimit = 20) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? defaultLimit : Number(query.limit);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) return null;
  return { page, limit };
}

function currentPlanStages(now) {
  return [
    { $lookup: { from: UserSubscription.collection.name, localField: "_id", foreignField: "user", as: "subscriptionRecords" } },
    { $addFields: { subscription: { $arrayElemAt: ["$subscriptionRecords", 0] } } },
    { $addFields: { currentPlan: { $cond: [{ $and: [{ $in: ["$subscription.status", ENTITLED_SUBSCRIPTION_STATUSES] }, { $gt: ["$subscription.currentPeriodEnd", now] }] }, "$subscription.plan", "Free"] } } },
  ];
}

function formatSubscriptionUser(user, now) {
  const subscription = user.subscription;
  const isPeriodExpired = subscription?.currentPeriodEnd && subscription.currentPeriodEnd <= now;
  const expiredStatus = isPeriodExpired && ENTITLED_SUBSCRIPTION_STATUSES.includes(subscription.status);
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role || "user",
    accountStatus: user.accountStatus || "active",
    createdAt: user.createdAt,
    lastActivityAt: user.lastActivityAt,
    plan: user.currentPlan || "Free",
    subscriptionStatus: subscription ? (expiredStatus ? "expired" : subscription.status) : "none",
    billingInterval: subscription?.billingInterval || null,
    currentPeriodStart: subscription?.currentPeriodStart || null,
    currentPeriodEnd: subscription?.currentPeriodEnd || null,
  };
}

router.post("/login", async (req, res) => {
  const adminSecret = getAdminJwtSecret();
  if (!adminSecret) return res.status(503).json({ message: "Admin authentication is not configured." });
  const now = Date.now();
  const ip = req.ip || "unknown";
  const attempts = loginAttempts.get(ip);
  if (attempts && attempts.resetAt > now && attempts.count >= 8) return res.status(429).json({ message: "Too many sign-in attempts. Try again in 15 minutes." });
  if (attempts && attempts.resetAt <= now) loginAttempts.delete(ip);
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!email || !password || email.length > 254 || password.length > 200) return res.status(400).json({ message: "Enter a valid email and password." });
  try {
    const user = await User.findOne({ email }).select("password name email role accountStatus");
    const passwordMatches = await bcrypt.compare(password, user?.password || DUMMY_PASSWORD_HASH);
    const valid = Boolean(user && user.role === "admin" && user.accountStatus !== "suspended" && passwordMatches);
    await AuditLog.create({ actor: user?._id || null, action: "admin.login", severity: valid ? "info" : "warning", outcome: valid ? "success" : "failure", ipAddress: req.ip || "" });
    if (!valid) {
      const current = loginAttempts.get(ip);
      loginAttempts.set(ip, { count: (current?.resetAt > now ? current.count : 0) + 1, resetAt: current?.resetAt > now ? current.resetAt : now + 15 * 60 * 1000 });
      return res.status(401).json({ message: "Invalid email or password." });
    }
    loginAttempts.delete(ip);
    const { token, sessionId } = createAdminToken(user._id);
    await AdminSession.create({ sessionHash: require("../config/adminSession").hashSessionId(sessionId), user: user._id, expiresAt: new Date(Date.now() + require("../config/adminSession").ADMIN_SESSION_MAX_AGE) });
    res.cookie(ADMIN_SESSION_COOKIE, token, COOKIE_OPTIONS).json({ user: { name: user.name, email: user.email } });
  } catch (error) {
    console.error("Admin login failed", error.message);
    res.status(500).json({ message: "Unable to sign in right now." });
  }
});

router.post("/logout", async (req, res) => {
  try {
    const token = (req.headers.cookie || "").split(";").map(part => part.trim()).find(part => part.startsWith(`${ADMIN_SESSION_COOKIE}=`))?.slice(ADMIN_SESSION_COOKIE.length + 1);
    if (token) {
      const decoded = jwt.verify(token, getAdminJwtSecret());
      if (decoded?.sid) await AdminSession.updateOne({ sessionHash: require("../config/adminSession").hashSessionId(decoded.sid), revokedAt: null }, { $set: { revokedAt: new Date(), expiresAt: new Date() } });
    }
    return res.clearCookie(ADMIN_SESSION_COOKIE, { ...COOKIE_OPTIONS, maxAge: undefined }).json({ message: "Signed out." });
  } catch { return res.clearCookie(ADMIN_SESSION_COOKIE, { ...COOKIE_OPTIONS, maxAge: undefined }).json({ message: "Signed out." }); }
});
router.get("/session", adminMiddleware, async (req, res) => {
  const user = await User.findById(req.admin.userId).select("name email").lean();
  res.json({ user });
});

router.use(adminMiddleware);

router.put("/profile", async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (name.length < 2 || name.length > 100) return res.status(400).json({ message: "Name must be between 2 and 100 characters." });
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: "Enter a valid email address." });
  try {
    const duplicate = await User.exists({ email, _id: { $ne: req.admin.userId } });
    if (duplicate) return res.status(409).json({ message: "That email address is already in use." });
    const user = await User.findById(req.admin.userId);
    if (!user || user.role !== "admin" || user.accountStatus !== "active") return res.status(403).json({ message: "Admin access required." });
    user.name = name;
    user.email = email;
    await user.save();
    await AuditLog.create({ actor: user._id, action: "admin.profile_updated", severity: "info", outcome: "success", ipAddress: req.ip || "" });
    res.json({ user: { name: user.name, email: user.email } });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "That email address is already in use." });
    console.error("Admin profile update failed", error.message);
    res.status(500).json({ message: "Unable to update the profile right now." });
  }
});

router.put("/password", async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  if (typeof currentPassword !== "string" || !currentPassword || currentPassword.length > 200 || typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 200 || typeof confirmPassword !== "string" || confirmPassword.length > 200) {
    return res.status(400).json({ message: "Enter your current password and a new password of at least 8 characters with a special character." });
  }
  if (!/[^A-Za-z0-9]/.test(newPassword)) return res.status(400).json({ message: "Your new password must include at least one special character." });
  if (newPassword !== confirmPassword) return res.status(400).json({ message: "The new passwords do not match." });
  try {
    const user = await User.findById(req.admin.userId).select("password role accountStatus");
    if (!user || user.role !== "admin" || user.accountStatus !== "active") return res.status(403).json({ message: "Admin access required." });
    if (!(await bcrypt.compare(currentPassword, user.password))) return res.status(401).json({ message: "Current password is incorrect." });
    user.password = newPassword;
    await user.save();
    await AuditLog.create({ actor: user._id, action: "admin.password_changed", severity: "warning", outcome: "success", ipAddress: req.ip || "" });
    res.json({ message: "Password updated successfully." });
  } catch (error) {
    console.error("Admin password update failed", error.message);
    res.status(500).json({ message: "Unable to update the password right now." });
  }
});

router.get("/overview", async (req, res) => {
  try {
    const days = Math.min(Math.max(Number.parseInt(req.query.days, 10) || 7, 1), 3650);
    const interval = ["day", "week", "month", "year"].includes(req.query.interval) ? req.query.interval : "day";
    const now = new Date();
    const start = new Date(now); start.setUTCDate(start.getUTCDate() - days + 1); start.setUTCHours(0, 0, 0, 0);
    const dayStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const monthStart = new Date(now); monthStart.setUTCDate(monthStart.getUTCDate() - 29); monthStart.setUTCHours(0, 0, 0, 0);
    const [totalUsers, newUsers, activeDaily, activeMonthly, plans, dailySignups, dailyActivity, features, events, verifiedPayments, failedPayments] = await Promise.all([
      User.countDocuments({ $or: [{ role: "user" }, { role: { $exists: false } }, { role: null }] }),
      User.countDocuments({ $and: [{ $or: [{ role: "user" }, { role: { $exists: false } }, { role: null }] }, { createdAt: { $gte: start, $lte: now } }] }),
      ActivityEvent.distinct("user", { createdAt: { $gte: dayStart, $lte: now }, user: { $ne: null }, outcome: "success" }).then(ids => ids.length),
      ActivityEvent.distinct("user", { createdAt: { $gte: monthStart, $lte: now }, user: { $ne: null }, outcome: "success" }).then(ids => ids.length),
      User.aggregate([{ $match: { $or: CUSTOMER_ROLES } }, ...currentPlanStages(now), { $group: { _id: "$currentPlan", count: { $sum: 1 } } }]),
      User.aggregate([{ $match: { $and: [{ $or: [{ role: "user" }, { role: { $exists: false } }, { role: null }] }, { createdAt: { $gte: start, $lte: now } }] } }, { $group: { _id: { $dateTrunc: { date: "$createdAt", unit: interval, ...(interval === "week" ? { startOfWeek: "monday" } : {}) } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      ActivityEvent.aggregate([{ $match: { createdAt: { $gte: start, $lte: now }, user: { $ne: null }, outcome: "success" } }, { $group: { _id: { $dateTrunc: { date: "$createdAt", unit: interval, ...(interval === "week" ? { startOfWeek: "monday" } : {}) } }, users: { $addToSet: "$user" } } }, { $project: { count: { $size: "$users" } } }, { $sort: { _id: 1 } }]),
      ActivityEvent.aggregate([{ $match: { createdAt: { $gte: start, $lte: now } } }, { $group: { _id: "$feature", events: { $sum: 1 }, users: { $addToSet: "$user" }, failures: { $sum: { $cond: [{ $eq: ["$outcome", "failure"] }, 1, 0] } } } }, { $project: { feature: "$_id", events: 1, uniqueUsers: { $size: "$users" }, failures: 1 } }, { $sort: { events: -1 } }]),
      ActivityEvent.find({ createdAt: { $gte: start } }).sort({ createdAt: -1 }).limit(8).select("event feature outcome createdAt").lean(),
      PaymentTransaction.aggregate([{ $match: { status: "success", entitlementAppliedAt: { $type: "date" }, paidAt: { $gte: start, $lte: now }, currency: "NGN" } }, { $group: { _id: "$plan", amountKobo: { $sum: "$amountKobo" }, users: { $addToSet: "$user" } } }]),
      PaymentTransaction.countDocuments({ status: { $in: ["failed", "review"] }, createdAt: { $gte: start, $lte: now } }),
    ]);
    const planCounts = { Free: 0, Plus: 0, Pro: 0 };
    plans.forEach(({ _id, count }) => { if (_id in planCounts) planCounts[_id] = count; });
    const verifiedRevenueKobo = verifiedPayments.reduce((sum, row) => sum + row.amountKobo, 0);
    res.json({ range: { days, interval, start, end: now }, metrics: { totalUsers, newUsers, activeDaily, activeMonthly, plans: planCounts, verifiedRevenueKobo, verifiedPayments: verifiedPayments.reduce((sum, row) => sum + row.users.length, 0), failedPayments, unresolvedAlerts: failedPayments }, charts: { signups: dailySignups.map(row => ({ ...row, _id: row._id.toISOString() })), activity: dailyActivity.map(row => ({ ...row, _id: row._id.toISOString() })), features }, recentEvents: events, availability: { revenue: "Backend-verified NGN payment records; historical Paystack records are retained", subscriptions: "Plan counts use active, unexpired subscription records", ai: "No AI integration configured", bank: "No bank sync integration configured", alerts: failedPayments ? `${failedPayments} failed or review payments need attention` : "No failed or review payments in selected period" } });
  } catch (error) {
    console.error("Admin overview failed", error.message);
    res.status(500).json({ message: "Unable to load admin analytics." });
  }
});

router.get("/revenue", async (req, res) => {
  const range = reportRange(req.query);
  if (!range) return res.status(400).json({ message: "Days must be an integer between 1 and 3650." });
  const previousStart = new Date(range.start.getTime() - range.days * 86400000);
  const [planRows, trend, statusRows, previousRows, attemptTotal] = await Promise.all([
    PaymentTransaction.aggregate([
      { $match: { status: "success", entitlementAppliedAt: { $type: "date" }, paidAt: { $gte: range.start, $lte: range.end }, currency: "NGN" } },
      { $group: { _id: "$plan", amountKobo: { $sum: "$amountKobo" }, count: { $sum: 1 }, customers: { $addToSet: "$user" } } },
    ]),
    PaymentTransaction.aggregate([
      { $match: { status: "success", entitlementAppliedAt: { $type: "date" }, paidAt: { $gte: range.start, $lte: range.end }, currency: "NGN" } },
      { $group: { _id: { $dateTrunc: { date: "$paidAt", unit: "day" } }, amountKobo: { $sum: "$amountKobo" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    PaymentTransaction.aggregate([
      { $match: { createdAt: { $gte: range.start, $lte: range.end } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    PaymentTransaction.aggregate([
      { $match: { status: "success", entitlementAppliedAt: { $type: "date" }, paidAt: { $gte: previousStart, $lt: range.start }, currency: "NGN" } },
      { $group: { _id: null, amountKobo: { $sum: "$amountKobo" } } },
    ]),
    PaymentTransaction.countDocuments({ createdAt: { $gte: range.start, $lte: range.end } }),
  ]);
  const byPlan = { Plus: { amountKobo: 0, payments: 0, customers: 0 }, Pro: { amountKobo: 0, payments: 0, customers: 0 } };
  planRows.forEach(row => { if (row._id in byPlan) byPlan[row._id] = { amountKobo: row.amountKobo, payments: row.count, customers: row.customers.length }; });
  const grossKobo = byPlan.Plus.amountKobo + byPlan.Pro.amountKobo;
  const previousGrossKobo = previousRows[0]?.amountKobo || 0;
  const statuses = { initializing: 0, pending: 0, success: 0, failed: 0, review: 0 };
  statusRows.forEach(row => { if (row._id in statuses) statuses[row._id] = row.count; });
  return res.json({ available: true, provider: "Bachs", historicalProviderRecordsRetained: true, currency: "NGN", range: { days: range.days, start: range.start, end: range.end }, grossKobo, successfulPayments: byPlan.Plus.payments + byPlan.Pro.payments, averagePaymentKobo: grossKobo ? Math.round(grossKobo / (byPlan.Plus.payments + byPlan.Pro.payments)) : 0, previousGrossKobo, byPlan, trend: trend.map(row => ({ date: row._id, amountKobo: row.amountKobo, payments: row.count })), attempts: { total: attemptTotal, statuses }, refunds: { available: false }, settlement: { available: false } });
});

router.get("/analytics", async (req, res) => {
  const range = reportRange(req.query);
  if (!range) return res.status(400).json({ message: "Days must be an integer between 1 and 3650." });
  const match = { createdAt: { $gte: range.start, $lte: range.end } };
  const activeStart = new Date(Date.now() - 30 * 60 * 1000);
  const [events, visitors, sessions, pageViews, activeVisitors, trend, topPages, sources, devices, browsers, landingAndExitRows, started] = await Promise.all([
    SiteAnalyticsEvent.aggregate([{ $match: match }, { $group: { _id: "$event", count: { $sum: 1 }, sessions: { $addToSet: "$sessionHash" } } }]),
    SiteAnalyticsEvent.distinct("visitorHash", { ...match, visitorHash: { $ne: "" } }).then(values => values.length),
    SiteAnalyticsEvent.distinct("sessionHash", { ...match, sessionHash: { $ne: "" } }).then(values => values.length),
    SiteAnalyticsEvent.countDocuments({ ...match, event: "page_view" }),
    SiteAnalyticsEvent.distinct("visitorHash", { event: "page_view", createdAt: { $gte: activeStart }, visitorHash: { $ne: "" } }).then(values => values.length),
    SiteAnalyticsEvent.aggregate([{ $match: { ...match, event: "page_view" } }, { $group: { _id: { $dateTrunc: { date: "$createdAt", unit: range.days <= 90 ? "day" : range.days <= 730 ? "week" : "month" } }, pageViews: { $sum: 1 }, visitors: { $addToSet: "$visitorHash" }, sessions: { $addToSet: "$sessionHash" } } }, { $sort: { _id: 1 } }]),
    SiteAnalyticsEvent.aggregate([{ $match: { ...match, event: "page_view", path: { $ne: "" } } }, { $group: { _id: "$path", pageViews: { $sum: 1 }, visitors: { $addToSet: "$visitorHash" } } }, { $project: { path: "$_id", pageViews: 1, uniqueVisitors: { $size: "$visitors" } } }, { $sort: { pageViews: -1 } }, { $limit: 10 }]),
    SiteAnalyticsEvent.aggregate([{ $match: { ...match, event: "page_view" } }, { $group: { _id: "$source", count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
    SiteAnalyticsEvent.aggregate([{ $match: { ...match, event: "page_view" } }, { $group: { _id: "$device", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    SiteAnalyticsEvent.aggregate([{ $match: { ...match, event: "page_view" } }, { $group: { _id: "$browser", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    SiteAnalyticsEvent.aggregate([
      { $match: { ...match, event: "page_view", sessionHash: { $ne: "" }, path: { $ne: "" } } },
      { $sort: { sessionHash: 1, createdAt: 1 } },
      { $group: { _id: "$sessionHash", landing: { $first: "$path" }, exit: { $last: "$path" } } },
      { $facet: { landing: [{ $group: { _id: "$landing", sessions: { $sum: 1 } } }, { $sort: { sessions: -1 } }, { $limit: 5 }], exits: [{ $group: { _id: "$exit", sessions: { $sum: 1 } } }, { $sort: { sessions: -1 } }, { $limit: 5 }] } },
    ]),
    SiteAnalyticsEvent.findOne().sort({ createdAt: 1 }).select("createdAt").lean(),
  ]);
  const byEvent = Object.fromEntries(events.map(row => [row._id, { count: row.count, sessions: row.sessions.filter(Boolean).length }]));
  const landingAndExit = landingAndExitRows[0] || { landing: [], exits: [] };
  return res.json({ range: { days: range.days, start: range.start, end: range.end }, trackingStartedAt: started?.createdAt || null, metrics: { uniqueVisitors: visitors, visits: sessions, activeVisitors30m: activeVisitors, pageViews }, events: { pricingViews: byEvent.pricing_viewed?.count || 0, upgradeClicks: byEvent.upgrade_clicked?.count || 0, signupStarts: byEvent.signup_started?.count || 0, completedSignups: byEvent.signup_completed?.count || 0, checkoutStarts: byEvent.checkout_started?.count || 0, completedPayments: byEvent.payment_completed?.count || 0 }, funnel: { signupStartedSessions: byEvent.signup_started?.sessions || 0, signupCompletedSessions: byEvent.signup_completed?.sessions || 0, checkoutStartedSessions: byEvent.checkout_started?.sessions || 0, paymentCompletedSessions: byEvent.payment_completed?.sessions || 0 }, trend: trend.map(row => ({ date: row._id, pageViews: row.pageViews, visitors: row.visitors.filter(Boolean).length, visits: row.sessions.filter(Boolean).length })), topPages, landingPages: landingAndExit.landing.map(row => ({ path: row._id, sessions: row.sessions })), exitPages: landingAndExit.exits.map(row => ({ path: row._id, sessions: row.sessions })), sources: sources.map(row => ({ source: row._id || "Direct", count: row.count })), devices: devices.map(row => ({ device: row._id, count: row.count })), browsers: browsers.map(row => ({ browser: row._id, count: row.count })) });
});

router.get("/subscriptions", async (req, res) => {
  const pagination = reportPagination(req.query);
  const range = req.query.days === undefined ? null : reportRange(req.query);
  if (!pagination) return res.status(400).json({ message: "Page must be a positive integer and limit must be between 1 and 100." });
  if (req.query.days !== undefined && !range) return res.status(400).json({ message: "Days must be an integer between 1 and 3650." });
  if (req.query.plan && !["Free", "Plus", "Pro"].includes(req.query.plan)) return res.status(400).json({ message: "Invalid subscription plan filter." });
  if (req.query.status && !["active", "non_renewing", "attention", "cancelled", "expired"].includes(req.query.status)) return res.status(400).json({ message: "Invalid subscription status filter." });
  const now = new Date();
  const [planRows, statusRows, subscriptionQuery] = await Promise.all([
    User.aggregate([{ $match: { $or: CUSTOMER_ROLES } }, ...currentPlanStages(now), { $group: { _id: "$currentPlan", count: { $sum: 1 } } }]),
    UserSubscription.aggregate([
      { $lookup: { from: User.collection.name, localField: "user", foreignField: "_id", as: "account" } },
      { $unwind: "$account" }, { $match: { $or: CUSTOMER_ROLES.map(condition => Object.fromEntries(Object.entries(condition).map(([key, value]) => [`account.${key}`, value]))) } },
      { $addFields: { reportStatus: { $cond: [{ $and: [{ $lte: ["$currentPeriodEnd", now] }, { $in: ["$status", ENTITLED_SUBSCRIPTION_STATUSES] }] }, "expired", "$status"] } } },
      { $group: { _id: "$reportStatus", count: { $sum: 1 } } },
    ]),
    (async () => {
      const match = {};
      if (req.query.plan && req.query.plan !== "Free") match.plan = req.query.plan;
      if (range) match.createdAt = { $gte: range.start, $lte: range.end };
      const stages = [
        { $match: match },
        { $lookup: { from: User.collection.name, localField: "user", foreignField: "_id", as: "account" } },
        { $unwind: "$account" },
        { $match: { $or: CUSTOMER_ROLES.map(condition => Object.fromEntries(Object.entries(condition).map(([key, value]) => [`account.${key}`, value]))) } },
        { $addFields: { reportStatus: { $cond: [{ $and: [{ $lte: ["$currentPeriodEnd", now] }, { $in: ["$status", ENTITLED_SUBSCRIPTION_STATUSES] }] }, "expired", "$status"] } } },
        ...(req.query.status ? [{ $match: { reportStatus: req.query.status } }] : []),
        { $facet: { records: [{ $sort: { createdAt: -1 } }, { $skip: (pagination.page - 1) * pagination.limit }, { $limit: pagination.limit }, { $project: { plan: 1, billingInterval: 1, provider: 1, status: "$reportStatus", currentPeriodStart: 1, currentPeriodEnd: 1, createdAt: 1, accountName: "$account.name", accountEmail: "$account.email" } }], total: [{ $count: "count" }] } },
      ];
      return UserSubscription.aggregate(stages);
    })(),
  ]);
  const plans = { Free: 0, Plus: 0, Pro: 0 };
  planRows.forEach(row => { if (row._id in plans) plans[row._id] = row.count; });
  const statuses = { active: 0, non_renewing: 0, attention: 0, cancelled: 0, expired: 0 };
  statusRows.forEach(row => { if (row._id in statuses) statuses[row._id] = row.count; });
  const result = subscriptionQuery[0] || { records: [], total: [] };
  const total = result.total[0]?.count || 0;
  return res.json({ plans, statuses, subscriptions: result.records, page: pagination.page, limit: pagination.limit, total, pages: Math.ceil(total / pagination.limit), range: range && { days: range.days, start: range.start, end: range.end } });
});

router.get("/payments", async (req, res) => {
  const pagination = reportPagination(req.query);
  const range = req.query.days === undefined ? null : reportRange(req.query);
  if (!pagination) return res.status(400).json({ message: "Page must be a positive integer and limit must be between 1 and 100." });
  if (req.query.days !== undefined && !range) return res.status(400).json({ message: "Days must be an integer between 1 and 3650." });
  if (req.query.plan && !["Plus", "Pro"].includes(req.query.plan)) return res.status(400).json({ message: "Invalid payment plan filter." });
  if (req.query.status && !["initializing", "pending", "success", "failed", "review"].includes(req.query.status)) return res.status(400).json({ message: "Invalid payment status filter." });
  const match = {};
  if (req.query.plan) match.plan = req.query.plan;
  if (req.query.status) match.status = req.query.status;
  if (range) match.createdAt = { $gte: range.start, $lte: range.end };
  const [payments, total] = await Promise.all([
    PaymentTransaction.find(match).sort({ createdAt: -1 }).skip((pagination.page - 1) * pagination.limit).limit(pagination.limit).populate("user", "name email").select("reference user plan billingInterval amount amountKobo currency provider status createdAt paidAt providerTransactionId entitlementAppliedAt").lean(),
    PaymentTransaction.countDocuments(match),
  ]);
  return res.json({ payments: payments.map(payment => ({ reference: payment.reference, customer: payment.user ? { name: payment.user.name, email: payment.user.email } : null, plan: payment.plan, billingInterval: payment.billingInterval, amount: payment.amount || "", amountKobo: payment.amountKobo, currency: payment.currency, provider: payment.provider === "bachs" ? "Bachs" : "Paystack", status: payment.status, createdAt: payment.createdAt, paidAt: payment.paidAt, verified: payment.status === "success" && Boolean(payment.entitlementAppliedAt) })), page: pagination.page, limit: pagination.limit, total, pages: Math.ceil(total / pagination.limit), refundsTracked: false, settlementTracked: false });
});

router.get("/users", async (req, res) => {
  try {
    const pagination = reportPagination(req.query);
    const range = req.query.days === undefined ? null : reportRange(req.query);
    if (!pagination) return res.status(400).json({ message: "Page must be a positive integer and limit must be between 1 and 100." });
    if (req.query.days !== undefined && !range) return res.status(400).json({ message: "Days must be an integer between 1 and 3650." });
    if (req.query.plan && !["Free", "Plus", "Pro"].includes(req.query.plan)) return res.status(400).json({ message: "Invalid user plan filter." });
    if (req.query.status && !["active", "suspended"].includes(req.query.status)) return res.status(400).json({ message: "Invalid account status filter." });
    const { page, limit } = pagination;
    const clauses = [{ $or: CUSTOMER_ROLES }];
    if (typeof req.query.search === "string" && req.query.search.trim()) clauses.push({ $or: ["name", "email"].map(field => ({ [field]: { $regex: req.query.search.trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } })) });
    if (["active", "suspended"].includes(req.query.status)) clauses.push({ $or: [{ accountStatus: req.query.status }, ...(req.query.status === "active" ? [{ accountStatus: { $exists: false } }, { accountStatus: null }] : [])] });
    if (range) clauses.push({ createdAt: { $gte: range.start, $lte: range.end } });
    const now = new Date();
    const pipeline = [
      { $match: { $and: clauses } },
      ...currentPlanStages(now),
      ...(["Free", "Plus", "Pro"].includes(req.query.plan) ? [{ $match: { currentPlan: req.query.plan } }] : []),
      { $facet: {
        users: [{ $sort: { createdAt: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit }, { $project: { name: 1, email: 1, role: 1, accountStatus: 1, createdAt: 1, lastActivityAt: 1, currentPlan: 1, subscription: 1 } }],
        total: [{ $count: "count" }],
      } },
    ];
    const [result] = await User.aggregate(pipeline);
    const users = result.users.map(user => formatSubscriptionUser(user, now));
    const total = result.total[0]?.count || 0;
    res.json({ users, page, limit, total, pages: Math.ceil(total / limit) });
  } catch (error) { console.error("Admin users query failed", error.message); res.status(500).json({ message: "Unable to load users." }); }
});

router.delete("/users/:id", async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Invalid user ID." });
  if (String(req.admin.userId).toLowerCase() === id.toLowerCase()) return res.status(403).json({ message: "You cannot delete your own administrator account." });
  let session;
  try {
    session = await mongoose.startSession();
    let deletedUser;
    await session.withTransaction(async () => {
      const target = await User.findById(id).select("name email role").session(session).lean();
      if (!target) { const error = new Error("User not found."); error.status = 404; throw error; }
      if (target.role === "admin" || target.role === "analyst") { const error = new Error("Administrator accounts are protected from user management deletion."); error.status = 403; throw error; }
      await Transaction.deleteMany({ user: target._id }, { session });
      await ActivityEvent.deleteMany({ user: target._id }, { session });
      const removal = await User.deleteOne({ _id: target._id, role: { $nin: ["admin", "analyst"] } }, { session });
      if (removal.deletedCount !== 1) { const error = new Error("User could not be deleted."); error.status = 409; throw error; }
      // Keep historical security audit records and identify the removed account by ID only.
      await AuditLog.create([{ actor: req.admin.userId, action: "user.deleted", targetId: String(target._id), severity: "warning", outcome: "success", ipAddress: req.ip || "" }], { session });
      deletedUser = { id: String(target._id), name: target.name, email: target.email };
    });
    if (!deletedUser) return res.status(404).json({ message: "User not found." });
    res.json({ message: "User and associated transaction history were permanently deleted.", user: deletedUser });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    console.error("Admin user deletion failed", error.message);
    res.status(503).json({ message: "User deletion could not be completed safely. No partial deletion was committed." });
  } finally {
    await session?.endSession();
  }
});

router.get("/audit", async (req, res) => {
  const pagination = reportPagination(req.query, 25);
  const range = req.query.days === undefined ? null : reportRange(req.query);
  if (!pagination) return res.status(400).json({ message: "Page must be a positive integer and limit must be between 1 and 100." });
  if (req.query.days !== undefined && !range) return res.status(400).json({ message: "Days must be an integer between 1 and 3650." });
  if (req.query.severity && !["info", "warning", "critical"].includes(req.query.severity)) return res.status(400).json({ message: "Invalid audit severity filter." });
  if (req.query.search !== undefined && (typeof req.query.search !== "string" || req.query.search.length > 80)) return res.status(400).json({ message: "Audit search must be 80 characters or fewer." });
  const filter = {};
  if (req.query.severity) filter.severity = req.query.severity;
  if (range) filter.createdAt = { $gte: range.start, $lte: range.end };
  if (req.query.search?.trim()) filter.action = { $regex: req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const { page, limit } = pagination;
  const [logs, total] = await Promise.all([AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("actor", "name email").lean(), AuditLog.countDocuments(filter)]);
  res.json({ logs, page, limit, total, pages: Math.ceil(total / limit) });
});

router.get("/health", async (_req, res) => {
  const bachsConfigured = Boolean(
    process.env.BACHS_API_KEY
      && process.env.BACHS_WEBHOOK_SECRET
      && process.env.BACHS_SUCCESS_URL
      && process.env.BACHS_CANCEL_URL
      && process.env.BACHS_PRODUCT_PLUS_MONTHLY
      && process.env.BACHS_PRODUCT_PLUS_YEARLY
      && process.env.BACHS_PRODUCT_PRO_MONTHLY
      && process.env.BACHS_PRODUCT_PRO_YEARLY,
  );
  res.json({ database: mongoose.connection.readyState === 1 ? "connected" : "unavailable", payment: bachsConfigured ? "configuration_present" : "not_configured", analytics: "connected", ai: "not_configured", bankSync: "not_configured", monitoring: "basic_request_health_only" });
});

module.exports = router;

