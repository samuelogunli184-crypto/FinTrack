const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const adminMiddleware = require("../middleware/adminMiddleware");
const AdminSession = require("../models/AdminSession");

process.env.JWT_SECRET = "admin-middleware-test-secret";
process.env.ADMIN_JWT_SECRET = "admin-middleware-admin-secret";

function invoke(cookie) {
  const req = { headers: { cookie: cookie || "" } };
  const result = { statusCode: 200, body: null, next: false, cookie: null };
  const res = { status(code) { result.statusCode = code; return this; }, json(body) { result.body = body; return this; }, cookie(name, value, options) { result.cookie = { name, value, options }; } };
  return { req, result, run: () => new Promise(resolve => { res.json = body => { result.body = body; resolve(result); return res; }; adminMiddleware(req, res, () => { result.next = true; resolve(result); }); }) };
}

test("rejects requests without an admin session", async () => {
  const { result, run } = invoke();
  await run();
  assert.equal(result.statusCode, 401);
});

test("rejects a user-scoped JWT", async () => {
  const token = jwt.sign({ userId: "abc", scope: "user" }, process.env.ADMIN_JWT_SECRET);
  const { result, run } = invoke(`admin_session=${token}`);
  await run();
  assert.equal(result.statusCode, 403);
});

test("checks the current persisted role before allowing an admin session", async () => {
  const original = User.findById;
  const originalSession = AdminSession.findOne;
  AdminSession.findOne = () => ({ lean: async () => ({ _id: "session", expiresAt: new Date(Date.now() + 7200000) }) });
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: "abc", role: "user", accountStatus: "active" }) }) });
  try {
    const token = jwt.sign({ userId: "abc", scope: "admin", sid: "session-id" }, process.env.ADMIN_JWT_SECRET);
    const { result, run } = invoke(`admin_session=${token}`);
    await run();
    assert.equal(result.statusCode, 403);
    assert.equal(result.next, false);
  } finally { User.findById = original; AdminSession.findOne = originalSession; }
});

test("allows an active administrator after checking the database role", async () => {
  const original = User.findById;
  const originalSession = AdminSession.findOne;
  const originalUpdate = AdminSession.updateOne;
  AdminSession.findOne = () => ({ lean: async () => ({ _id: "session", expiresAt: new Date(Date.now() + 7200000) }) });
  AdminSession.updateOne = async () => ({});
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: "abc", role: "admin", accountStatus: "active" }) }) });
  try {
    const token = jwt.sign({ userId: "abc", scope: "admin", sid: "session-id" }, process.env.ADMIN_JWT_SECRET);
    const { req, result, run } = invoke(`admin_session=${token}`);
    await run();
    assert.equal(result.next, true);
    assert.equal(req.admin.userId, "abc");
  } finally { User.findById = original; AdminSession.findOne = originalSession; AdminSession.updateOne = originalUpdate; }
});

test("rejects an expired server-side session", async () => {
  const originalSession = AdminSession.findOne;
  AdminSession.findOne = () => ({ lean: async () => ({ _id: "expired", expiresAt: new Date(Date.now() - 1), revokedAt: null }) });
  try {
    const token = jwt.sign({ userId: "abc", scope: "admin", sid: "expired-id" }, process.env.ADMIN_JWT_SECRET);
    const { result, run } = invoke(`admin_session=${token}`);
    await run();
    assert.equal(result.statusCode, 401);
  } finally { AdminSession.findOne = originalSession; }
});

test("refreshes both the JWT and cookie on authenticated activity", async () => {
  const originalUser = User.findById;
  const originalSession = AdminSession.findOne;
  const originalUpdate = AdminSession.updateOne;
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: "abc", role: "admin", accountStatus: "active" }) }) });
  AdminSession.findOne = () => ({ lean: async () => ({ _id: "active", expiresAt: new Date(Date.now() + 1000), revokedAt: null }) });
  AdminSession.updateOne = async () => ({});
  try {
    const token = jwt.sign({ userId: "abc", scope: "admin", sid: "active-id" }, process.env.ADMIN_JWT_SECRET, { expiresIn: "2h" });
    const { result, run } = invoke(`admin_session=${token}`);
    await run();
    const refreshed = jwt.decode(result.cookie.value);
    assert.equal(refreshed.sid, "active-id");
    assert.ok(refreshed.exp > jwt.decode(token).exp - 2);
  } finally { User.findById = originalUser; AdminSession.findOne = originalSession; AdminSession.updateOne = originalUpdate; }
});
