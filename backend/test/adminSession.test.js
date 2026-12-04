const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.ADMIN_JWT_SECRET = "admin-session-test-secret";

test("admin sessions use a two-hour HttpOnly cookie and JWT lifetime", () => {
  delete process.env.NODE_ENV;
  delete require.cache[require.resolve("../config/adminSession")];
  const { ADMIN_COOKIE_OPTIONS, ADMIN_SESSION_MAX_AGE, createAdminToken } = require("../config/adminSession");
  assert.equal(ADMIN_SESSION_MAX_AGE, 2 * 60 * 60 * 1000);
  assert.equal(ADMIN_COOKIE_OPTIONS.httpOnly, true);
  assert.equal(ADMIN_COOKIE_OPTIONS.maxAge, ADMIN_SESSION_MAX_AGE);
  const decoded = jwt.decode(createAdminToken("admin-id").token);
  assert.equal(decoded.scope, "admin");
  assert.equal(decoded.exp - decoded.iat, 2 * 60 * 60);
});

test("production admin cookies are secure and cross-site compatible", () => {
  process.env.NODE_ENV = "production";
  delete require.cache[require.resolve("../config/adminSession")];
  const { ADMIN_COOKIE_OPTIONS } = require("../config/adminSession");
  assert.deepEqual(ADMIN_COOKIE_OPTIONS, { httpOnly: true, sameSite: "none", secure: true, path: "/api/admin", maxAge: 2 * 60 * 60 * 1000 });
  delete process.env.NODE_ENV;
});
