const crypto = require("crypto");
const SiteAnalyticsEvent = require("../models/SiteAnalyticsEvent");

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_PATHS = new Set(["/", "/plans", "/auth", "/dashboard", "/transactions", "/accounts", "/insights", "/settings", "/payment/callback", "/payment/checkout"]);

function hashIdentifier(value) {
  return ID_PATTERN.test(value || "") ? crypto.createHash("sha256").update(value).digest("hex") : "";
}

function classifyAgent(agent = "") {
  const userAgent = agent.toLowerCase();
  const device = /ipad|tablet/.test(userAgent) ? "Tablet" : /mobile|iphone|android/.test(userAgent) ? "Mobile" : userAgent ? "Desktop" : "Unknown";
  const browser = /edg\//.test(userAgent) ? "Edge" : /firefox\//.test(userAgent) ? "Firefox" : /chrome\//.test(userAgent) && !/edg\//.test(userAgent) ? "Chrome" : /safari\//.test(userAgent) && !/chrome\//.test(userAgent) ? "Safari" : "Other";
  return { device, browser };
}

function safeSource(value) {
  if (typeof value !== "string" || !value || value.length > 2048) return "Direct";
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host.length <= 120 ? host : "Other";
  } catch { return "Direct"; }
}

async function recordSiteEvent({ eventId, event, path = "", visitorId = "", sessionId = "", visitorHash = "", sessionHash = "", source = "Direct", userAgent = "" }) {
  if (!eventId || typeof eventId !== "string" || eventId.length > 120) return false;
  const { device, browser } = classifyAgent(userAgent);
  try {
    await SiteAnalyticsEvent.create({
      eventId,
      event,
      path: ALLOWED_PATHS.has(path) ? path : "",
      visitorHash: /^[a-f\d]{64}$/i.test(visitorHash) ? visitorHash : hashIdentifier(visitorId),
      sessionHash: /^[a-f\d]{64}$/i.test(sessionHash) ? sessionHash : hashIdentifier(sessionId),
      source: safeSource(source),
      device,
      browser,
    });
    return true;
  } catch (error) {
    if (error.code === 11000) return false;
    console.error("Site analytics event could not be recorded:", error.message);
    return false;
  }
}

module.exports = { ID_PATTERN, ALLOWED_PATHS, hashIdentifier, classifyAgent, safeSource, recordSiteEvent };
