const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ActivityEvent = require("../models/ActivityEvent");
const router = require("../routes/authRoutes");

process.env.JWT_SECRET = "auth-endpoints-test-secret";
const userId = "507f1f77bcf86cd799439031";
const validToken = jwt.sign({ userId }, process.env.JWT_SECRET);

async function withServer(run) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  try { await run(`http://127.0.0.1:${server.address().port}/api/auth`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("GET /api/auth/me returns the authenticated user's profile without its password", async () => {
  const originalFindById = User.findById;
  const profile = { _id: userId, name: "FinTrack User", email: "user@example.com", role: "user" };
  User.findById = id => {
    assert.equal(String(id), userId);
    return { select: async selection => {
      assert.equal(selection, "-password");
      return profile;
    } };
  };
  try {
    await withServer(async base => {
      const response = await fetch(`${base}/me`, { headers: { authorization: `Bearer ${validToken}` } });
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.equal(data.user.email, profile.email);
      assert.equal(data.user.name, profile.name);
      assert.equal(Object.hasOwn(data.user, "password"), false);
    });
  } finally { User.findById = originalFindById; }
});

test("GET /api/auth/me rejects missing, malformed, and invalid bearer credentials", async () => {
  await withServer(async base => {
    for (const authorization of [undefined, "Basic abc", "Bearer invalid-token"]) {
      const response = await fetch(`${base}/me`, { headers: authorization ? { authorization } : {} });
      assert.equal(response.status, 401);
    }
  });
});

test("does not expose the removed opening-balance endpoint", async () => {
  await withServer(async base => {
    const response = await fetch(`${base}/opening-balance`, {
      method: "PUT",
      headers: {
        authorization: `Bearer ${validToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        openingBalance: 100,
        openingBalanceDate: "2026-10-01",
      }),
    });
    assert.equal(response.status, 404);
  });
});

test("new registrations start as user-role Free accounts and return their initial plan", async () => {
  const originals = { findOne: User.findOne, create: User.create, updateOne: User.updateOne, activityCreate: ActivityEvent.create };
  const created = { _id: userId, name: "New FinTrack User", email: "new@example.com", role: "user", plan: "Free" };
  User.findOne = async () => null;
  User.create = async values => {
    assert.equal(values.role, "user");
    assert.equal(values.plan, "Free");
    return created;
  };
  User.updateOne = async () => ({ modifiedCount: 1 });
  ActivityEvent.create = async () => ({});
  try {
    await withServer(async base => {
      const response = await fetch(`${base}/signup`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: created.name, email: created.email, password: "test-password-123" }) });
      assert.equal(response.status, 201);
      const body = await response.json();
      assert.equal(body.user.role, "user");
      assert.equal(body.user.plan, "Free");
      assert.ok(body.token);
    });
  } finally {
    User.findOne = originals.findOne;
    User.create = originals.create;
    User.updateOne = originals.updateOne;
    ActivityEvent.create = originals.activityCreate;
  }
});
