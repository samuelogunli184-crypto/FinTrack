const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const adminMiddleware = require("../middleware/adminMiddleware");

process.env.JWT_SECRET = "admin-middleware-test-secret";
process.env.ADMIN_JWT_SECRET = "admin-middleware-admin-secret";

function invoke(cookie) {
  const req = { headers: { cookie: cookie || "" } };
  const result = { statusCode: 200, body: null, next: false };
  const res = { status(code) { result.statusCode = code; return this; }, json(body) { result.body = body; return this; } };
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
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: "abc", role: "user", accountStatus: "active" }) }) });
  try {
    const token = jwt.sign({ userId: "abc", scope: "admin" }, process.env.ADMIN_JWT_SECRET);
    const { result, run } = invoke(`admin_session=${token}`);
    await run();
    assert.equal(result.statusCode, 403);
    assert.equal(result.next, false);
  } finally { User.findById = original; }
});

test("allows an active administrator after checking the database role", async () => {
  const original = User.findById;
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: "abc", role: "admin", accountStatus: "active" }) }) });
  try {
    const token = jwt.sign({ userId: "abc", scope: "admin" }, process.env.ADMIN_JWT_SECRET);
    const { req, result, run } = invoke(`admin_session=${token}`);
    await run();
    assert.equal(result.next, true);
    assert.equal(req.admin.userId, "abc");
  } finally { User.findById = original; }
});
