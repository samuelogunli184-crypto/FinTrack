const express = require("express");
const { ALLOWED_PATHS, ID_PATTERN, recordSiteEvent } = require("../services/siteAnalytics");

const router = express.Router();
const acceptedEvents = new Set(["page_view", "pricing_viewed", "upgrade_clicked", "signup_started"]);
const requestCounts = new Map();

router.post("/events", async (req, res) => {
  const now = Date.now();
  const key = req.ip || "unknown";
  const bucket = requestCounts.get(key);
  if (bucket && bucket.resetAt > now && bucket.count >= 120) return res.status(429).json({ message: "Analytics event limit reached." });
  if (!bucket || bucket.resetAt <= now) requestCounts.set(key, { count: 0, resetAt: now + 60000 });
  const current = requestCounts.get(key);
  current.count += 1;
  if (requestCounts.size > 10000) for (const [ip, value] of requestCounts) if (value.resetAt <= now) requestCounts.delete(ip);

  const { event, eventId, visitorId, sessionId, path, source } = req.body || {};
  if (!acceptedEvents.has(event) || typeof eventId !== "string" || eventId.length > 120 || !ID_PATTERN.test(visitorId || "") || !ID_PATTERN.test(sessionId || "") || typeof path !== "string" || !ALLOWED_PATHS.has(path)) {
    return res.status(400).json({ message: "Invalid analytics event." });
  }
  const safeReferrer = typeof source === "string" ? source : req.get("referer") || "";
  await recordSiteEvent({ eventId, event, path, visitorId, sessionId, source: safeReferrer, userAgent: req.get("user-agent") || "" });
  return res.status(202).json({ received: true });
});

module.exports = router;
