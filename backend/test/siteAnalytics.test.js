const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const SiteAnalyticsEvent = require("../models/SiteAnalyticsEvent");
const router = require("../routes/analyticsRoutes");
const { hashIdentifier, classifyAgent, safeSource } = require("../services/siteAnalytics");

const app = express();
app.use(express.json());
app.use("/api/analytics", router);

async function withServer(run) {
  const originalCreate = SiteAnalyticsEvent.create;
  const writes = [];
  SiteAnalyticsEvent.create = async document => { writes.push(document); return document; };
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  try { await run(`http://127.0.0.1:${server.address().port}/api/analytics`, writes); }
  finally { SiteAnalyticsEvent.create = originalCreate; await new Promise(resolve => server.close(resolve)); }
}

test("analytics identifiers are hashed and source URLs are reduced to referring hosts", () => {
  const id = "98d9a9b6-6ba8-4f24-b04e-0a0c0d318d09";
  assert.match(hashIdentifier(id), /^[a-f\d]{64}$/);
  assert.equal(hashIdentifier("not-an-id"), "");
  assert.deepEqual(classifyAgent("Mozilla/5.0 (iPhone) Chrome/120.0 Mobile"), { device: "Mobile", browser: "Chrome" });
  assert.equal(safeSource("https://example.com/path?email=private@example.com"), "example.com");
  assert.equal(safeSource("not a URL"), "Direct");
});

test("public analytics ingestion accepts consented page events without storing raw identifiers", async () => {
  const visitorId = "98d9a9b6-6ba8-4f24-b04e-0a0c0d318d09";
  const sessionId = "d1d75b1a-67a9-46b2-9c87-dc83112e82e1";
  await withServer(async (base, writes) => {
    const response = await fetch(`${base}/events`, {
      method: "POST", headers: { "content-type": "application/json", referer: "https://example.com/plans?email=private@example.com", "user-agent": "Mozilla/5.0 (iPhone) Safari/605.1" },
      body: JSON.stringify({ event: "page_view", eventId: "page-view-1", visitorId, sessionId, path: "/plans" }),
    });
    assert.equal(response.status, 202);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].event, "page_view");
    assert.equal(writes[0].path, "/plans");
    assert.equal(writes[0].source, "example.com");
    assert.equal(writes[0].visitorHash, hashIdentifier(visitorId));
    assert.equal(writes[0].sessionHash, hashIdentifier(sessionId));
    assert.equal(writes[0].visitorHash.includes(visitorId), false);
  });
});

test("browser analytics cannot forge completed signup or payment events", async () => {
  const visitorId = "98d9a9b6-6ba8-4f24-b04e-0a0c0d318d09";
  const sessionId = "d1d75b1a-67a9-46b2-9c87-dc83112e82e1";
  await withServer(async (base, writes) => {
    for (const event of ["signup_completed", "payment_completed"]) {
      const response = await fetch(`${base}/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event, eventId: `forged-${event}`, visitorId, sessionId, path: "/payment/callback" }) });
      assert.equal(response.status, 400);
    }
    assert.equal(writes.length, 0);
  });
});
