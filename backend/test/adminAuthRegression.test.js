const test = require("node:test");
const assert = require("node:assert/strict");
const { mock } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const AdminSession = require("../models/AdminSession");
const router = require("../routes/adminRoutes");
const { ADMIN_SESSION_MAX_AGE, hashSessionId } = require("../config/adminSession");

process.env.ADMIN_JWT_SECRET = "admin-auth-regression-secret";
const adminId = "507f1f77bcf86cd799439011";
const passwordHash = bcrypt.hashSync("correct-password", 4);
const admin = { _id: adminId, name: "Admin User", email: "admin@example.com", password: passwordHash, role: "admin", accountStatus: "active" };
const sessions = new Map();
let createCount = 0;

function sessionQuery(sessionHash) {
  return { lean: async () => { const session = sessions.get(sessionHash); return session?.revokedAt ? null : session || null; } };
}

function installMocks() {
  User.findOne = () => ({ select: async () => admin });
  User.findById = () => ({ select: () => ({ lean: async () => ({ _id: adminId, role: "admin", accountStatus: "active" }) }) });
  AuditLog.create = async () => ({});
  AdminSession.create = async record => { sessions.set(record.sessionHash, { ...record, _id: `session-${++createCount}` }); return record; };
  AdminSession.findOne = query => sessionQuery(query.sessionHash);
  AdminSession.updateOne = async (query, update) => {
    const current = sessions.get(query.sessionHash) || [...sessions.values()].find(value => String(value._id) === String(query._id));
    if (!current || current.revokedAt) return { matchedCount: 0 };
    Object.assign(current, update.$set || {});
    return { matchedCount: 1 };
  };
}

function cookieFrom(response) {
  return response.headers.getSetCookie().find(value => value.startsWith("admin_session="))?.split(";", 1)[0];
}

async function withServer(run) {
  installMocks();
  const app = express(); app.use(express.json()); app.use("/api/admin", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  try { await run(`http://127.0.0.1:${server.address().port}/api/admin`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

async function login(base, origin, cookie) {
  const headers = { origin, "content-type": "application/json" };
  if (cookie) headers.cookie = cookie;
  return fetch(`${base}/login`, { method: "POST", headers, body: JSON.stringify({ email: admin.email, password: "correct-password" }) });
}

test("valid production and localhost origins accept correct admin login", async () => {
  await withServer(async base => {
    const production = await login(base, "https://fintrackbeta.netlify.app");
    const development = await login(base, "http://localhost:5173");
    assert.equal(production.status, 200);
    assert.equal(development.status, 200);
  });
});

test("correct credentials replace expired or invalid admin cookies", async () => {
  await withServer(async base => {
    const expired = jwt.sign({ userId: adminId, scope: "admin", sid: "expired" }, process.env.ADMIN_JWT_SECRET, { expiresIn: -1 });
    const invalid = "admin_session=not-a-jwt";
    assert.equal((await login(base, "https://fintrackbeta.netlify.app", `admin_session=${expired}`)).status, 200);
    assert.equal((await login(base, "https://fintrackbeta.netlify.app", invalid)).status, 200);
  });
});

test("authenticated activity extends JWT and MongoDB expiration", async () => {
  const start = new Date("2026-01-01T00:00:00.000Z");
  mock.timers.enable({ apis: ["Date"], now: start });
  try { await withServer(async base => {
      const response = await login(base, "https://fintrackbeta.netlify.app");
      const cookie = cookieFrom(response);
      const token = cookie.slice("admin_session=".length);
      const decodedBefore = jwt.decode(token);
      const record = sessions.get(hashSessionId(decodedBefore.sid));
      record.expiresAt = new Date(Date.now() + 2000);
      mock.timers.setTime(start.getTime() + 1000);
      const sessionResponse = await fetch(`${base}/session`, { headers: { cookie } });
      assert.equal(sessionResponse.status, 200);
      const decodedAfter = jwt.decode(cookieFrom(sessionResponse).slice("admin_session=".length));
      const refreshed = sessions.get(hashSessionId(decodedBefore.sid));
      assert.ok(decodedAfter.exp > decodedBefore.exp);
      assert.equal(refreshed.expiresAt.getTime(), Date.now() + ADMIN_SESSION_MAX_AGE);
    }); } finally { mock.timers.reset(); }
});

test("session is rejected exactly after two controlled hours", async () => {
  const start = new Date("2026-01-01T00:00:00.000Z");
  mock.timers.enable({ apis: ["Date"], now: start });
  try {
    await withServer(async base => {
      const response = await login(base, "https://fintrackbeta.netlify.app");
      const cookie = cookieFrom(response);
      const token = jwt.decode(cookie.slice("admin_session=".length));
      sessions.get(hashSessionId(token.sid)).expiresAt = new Date(start.getTime() + ADMIN_SESSION_MAX_AGE);
      mock.timers.setTime(start.getTime() + ADMIN_SESSION_MAX_AGE + 1);
      const expired = await fetch(`${base}/session`, { headers: { cookie } });
      assert.equal(expired.status, 401);
    });
  } finally { mock.timers.reset(); }
});

test("logout revokes the session, rejects reuse, and fresh login creates a new session", async () => {
  await withServer(async base => {
    const firstLogin = await login(base, "https://fintrackbeta.netlify.app");
    const firstCookie = cookieFrom(firstLogin);
    const firstToken = jwt.decode(firstCookie.slice("admin_session=".length));
    const firstHash = hashSessionId(firstToken.sid);
    const logout = await fetch(`${base}/logout`, { method: "POST", headers: { origin: "https://fintrackbeta.netlify.app", cookie: firstCookie } });
    assert.equal(logout.status, 200);
    assert.ok(sessions.get(firstHash).revokedAt instanceof Date);
    assert.equal((await fetch(`${base}/session`, { headers: { cookie: firstCookie } })).status, 401);
    const secondLogin = await login(base, "https://fintrackbeta.netlify.app");
    const secondCookie = cookieFrom(secondLogin);
    const secondToken = jwt.decode(secondCookie.slice("admin_session=".length));
    assert.notEqual(secondToken.sid, firstToken.sid);
    assert.equal((await fetch(`${base}/session`, { headers: { cookie: secondCookie } })).status, 200);
  });
});

test("revoked sessions cannot refresh or access protected endpoints", async () => {
  await withServer(async base => {
    const response = await login(base, "https://fintrackbeta.netlify.app");
    const cookie = cookieFrom(response);
    const token = jwt.decode(cookie.slice("admin_session=".length));
    const record = sessions.get(hashSessionId(token.sid));
    record.revokedAt = new Date();
    const protectedResponse = await fetch(`${base}/session`, { headers: { cookie } });
    assert.equal(protectedResponse.status, 401);
    assert.equal(record.expiresAt.getTime() < Date.now() + ADMIN_SESSION_MAX_AGE, true);
  });
});
