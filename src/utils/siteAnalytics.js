import { apiUrl } from "./api";

const CONSENT_KEY = "fintrack-analytics-consent";
const VISITOR_KEY = "fintrack-analytics-visitor";
const SESSION_KEY = "fintrack-analytics-session";
const ALLOWED_PATHS = new Set(["/", "/plans", "/auth", "/dashboard", "/transactions", "/accounts", "/insights", "/settings", "/payment/callback", "/payment/checkout"]);
let lastPageView = { path: "", time: 0 };

function uuid() {
  return globalThis.crypto?.randomUUID?.() || "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, char => {
    const random = Math.random() * 16 | 0;
    return (char === "x" ? random : (random & 3 | 8)).toString(16);
  });
}

function storedId(storage, key) {
  try {
    let value = storage.getItem(key);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value || "")) {
      value = uuid();
      storage.setItem(key, value);
    }
    return value;
  } catch { return ""; }
}

export function getAnalyticsConsent() {
  try { return localStorage.getItem(CONSENT_KEY) || ""; } catch { return ""; }
}

export function setAnalyticsConsent(value) {
  if (!["accepted", "denied"].includes(value)) return;
  try { localStorage.setItem(CONSENT_KEY, value); } catch { /* Consent stays limited to the current page if storage is unavailable. */ }
  window.dispatchEvent(new CustomEvent("fintrack-analytics-consent", { detail: value }));
}

export function getAnalyticsContext() {
  if (getAnalyticsConsent() !== "accepted") return { visitorId: "", sessionId: "", source: "" };
  return {
    visitorId: storedId(localStorage, VISITOR_KEY),
    sessionId: storedId(sessionStorage, SESSION_KEY),
    source: document.referrer || "",
  };
}

export function trackSiteEvent(event, path = window.location.pathname) {
  if (getAnalyticsConsent() !== "accepted" || !["page_view", "pricing_viewed", "upgrade_clicked", "signup_started"].includes(event)) return;
  const safePath = ALLOWED_PATHS.has(path) ? path : "";
  if (event === "page_view") {
    const now = Date.now();
    if (lastPageView.path === safePath && now - lastPageView.time < 400) return;
    lastPageView = { path: safePath, time: now };
  }
  const { visitorId, sessionId, source } = getAnalyticsContext();
  if (!visitorId || !sessionId) return;
  const payload = JSON.stringify({ event, eventId: uuid(), visitorId, sessionId, path: safePath, source });
  const url = apiUrl("analytics/events");
  if (navigator.sendBeacon) {
    const queued = navigator.sendBeacon(url, new Blob([payload], { type: "application/json" }));
    if (queued) return;
  }
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => {});
}
