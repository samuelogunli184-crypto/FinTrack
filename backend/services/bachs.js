const { PLANS } = require("./subscriptionEntitlements");
const net = require("net");

const SANDBOX_URL = "https://sandbox-api.bachs.io";
const PRODUCTION_URL = "https://api.bachs.io";
const SANDBOX_CHECKOUT_HOST = "sandbox-checkout.bachs.io";
const PRODUCTION_CHECKOUT_HOST = "checkout.bachs.io";
const PRODUCT_ENV_KEYS = Object.freeze({
  Plus: { monthly: "BACHS_PRODUCT_PLUS_MONTHLY", yearly: "BACHS_PRODUCT_PLUS_YEARLY" },
  Pro: { monthly: "BACHS_PRODUCT_PRO_MONTHLY", yearly: "BACHS_PRODUCT_PRO_YEARLY" },
});

function getConfig() {
  const apiKey = process.env.BACHS_API_KEY || "";
  const baseUrl = process.env.BACHS_API_BASE_URL || SANDBOX_URL;
  let parsedBaseUrl;

  try { parsedBaseUrl = new URL(baseUrl); } catch {
    throw Object.assign(new Error("BACHS_API_BASE_URL must be a supported Bachs API URL."), { status: 503 });
  }

  if (![SANDBOX_URL, PRODUCTION_URL].includes(parsedBaseUrl.origin) || parsedBaseUrl.pathname !== "/" || parsedBaseUrl.search || parsedBaseUrl.hash) {
    throw Object.assign(new Error("BACHS_API_BASE_URL must be a supported Bachs API URL."), { status: 503 });
  }
  if (!apiKey || (parsedBaseUrl.origin === SANDBOX_URL && !apiKey.startsWith("sk_sandbox_")) || (parsedBaseUrl.origin === PRODUCTION_URL && !apiKey.startsWith("sk_live_"))) {
    throw Object.assign(new Error("BACHS_API_KEY must match the configured Bachs environment."), { status: 503 });
  }

  return {
    apiKey,
    baseUrl: parsedBaseUrl.origin,
    checkoutHostname: parsedBaseUrl.origin === SANDBOX_URL ? SANDBOX_CHECKOUT_HOST : PRODUCTION_CHECKOUT_HOST,
  };
}

function getProductId(plan, billingInterval) {
  const envKey = PRODUCT_ENV_KEYS[plan]?.[billingInterval];
  const productId = envKey ? process.env[envKey] || "" : "";
  if (!/^prod_[A-Za-z0-9]+$/.test(productId)) {
    const name = envKey || "BACHS_PRODUCT_ID";
    throw Object.assign(new Error(`${name} must contain a configured Bachs product ID.`), { status: 503 });
  }
  return productId;
}

function expectedAmount(plan, billingInterval) {
  const amount = PLANS[plan]?.prices?.[billingInterval];
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("The selected FinTrack plan has no valid price.");
  return `${amount.toFixed(2)}`;
}

function isPublicHttpsUrl(value) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password) return false;
    if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || hostname.endsWith(".internal")) return false;
    if (net.isIP(hostname) === 4) {
      const octets = hostname.split(".").map(Number);
      if (octets[0] === 0 || octets[0] === 10 || octets[0] === 127
        || (octets[0] === 169 && octets[1] === 254)
        || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
        || (octets[0] === 192 && octets[1] === 168)
        || (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127)) return false;
    }
    if (net.isIP(hostname) === 6) {
      const normalized = hostname.toLowerCase();
      if (normalized === "::" || normalized === "::1" || /^(fc|fd|fe[89ab])/.test(normalized)) return false;
    }
    return hostname.includes(".");
  } catch { return false; }
}

async function request(path, { method = "GET", body, idempotencyKey } = {}) {
  const { apiKey, baseUrl } = getConfig();
  const headers = { Authorization: `Bearer ${apiKey}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

  let response;
  try {
    response = await fetch(new URL(path, `${baseUrl}/`), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw Object.assign(new Error("Unable to reach Bachs."), { status: 502 });
  }

  let result;
  try { result = await response.json(); } catch {
    throw Object.assign(new Error("Bachs returned an unreadable response."), { status: 502 });
  }
  if (!response.ok) {
    const status = response.status === 401 || response.status === 403 ? 503 : 502;
    throw Object.assign(new Error("Bachs rejected the payment request."), { status, providerStatus: response.status, providerCode: result.error_code || "" });
  }
  return result;
}

async function verifyProduct(plan, billingInterval) {
  const productId = getProductId(plan, billingInterval);
  const product = await request(`/v1/products/${encodeURIComponent(productId)}`);
  const amount = expectedAmount(plan, billingInterval);

  if (product.id !== productId
    || product.status !== "active"
    || product.price?.price_type !== "fixed"
    || product.price?.currency !== "NGN"
    || product.price?.amount !== amount
    || product.billing_cycle !== null
    || product.trial_period !== null) {
    throw Object.assign(new Error("The configured Bachs product must be active, fixed-price, NGN, and one-time at the FinTrack plan price."), { status: 503 });
  }

  return { productId, amount };
}

async function createCheckoutSession({ productId, amount, email, name, reference, userId, plan, billingInterval }) {
  const successUrl = process.env.BACHS_SUCCESS_URL || "";
  const cancelUrl = process.env.BACHS_CANCEL_URL || "";
  if (!isPublicHttpsUrl(successUrl) || !isPublicHttpsUrl(cancelUrl)) {
    throw Object.assign(new Error("BACHS_SUCCESS_URL and BACHS_CANCEL_URL must be public HTTPS URLs."), { status: 503 });
  }

  const checkout = await request("/v1/checkout-sessions", {
    method: "POST",
    idempotencyKey: reference,
    body: {
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer: { email, ...(name ? { name } : {}) },
      billing_currency: "NGN",
      success_url: successUrl,
      cancel_url: cancelUrl,
      reference,
      metadata: { userId: String(userId), plan, billingInterval },
    },
  });

  let observedCheckoutUrl;
  try { observedCheckoutUrl = new URL(checkout.checkout_url); } catch {}
  const { checkoutHostname } = getConfig();
  const checkoutUrl = parseCheckoutUrl(checkout.checkout_url, checkoutHostname);
  if (!checkoutUrl || !checkout.checkout_id?.startsWith("chk_") || checkout.status !== "open") {
    console.error("Bachs checkout URL validation failed:", {
      hasCheckoutUrl: typeof checkout.checkout_url === "string" && checkout.checkout_url.length > 0,
      protocol: observedCheckoutUrl?.protocol || null,
      hostname: observedCheckoutUrl?.hostname || null,
      pathname: observedCheckoutUrl?.pathname || null,
      responseFields: Object.keys(checkout).sort(),
    });
    throw Object.assign(new Error("Bachs returned an invalid checkout URL."), { status: 502 });
  }

  return { ...checkout, checkout_url: checkoutUrl.toString(), amount };
}

function parseCheckoutUrl(value, expectedHostname) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:"
      || url.hostname !== expectedHostname
      || url.port
      || !/^\/c\/[^/]+$/.test(url.pathname)) return null;
    return url;
  } catch {
    return null;
  }
}

async function getCheckoutSession(checkoutId) {
  if (typeof checkoutId !== "string" || !/^chk_[A-Za-z0-9]+$/.test(checkoutId)) {
    throw Object.assign(new Error("Invalid Bachs checkout ID."), { status: 400 });
  }
  return request(`/v1/checkout-sessions/${encodeURIComponent(checkoutId)}`);
}

module.exports = {
  SANDBOX_URL,
  PRODUCTION_URL,
  SANDBOX_CHECKOUT_HOST,
  PRODUCTION_CHECKOUT_HOST,
  PRODUCT_ENV_KEYS,
  getConfig,
  getProductId,
  expectedAmount,
  isPublicHttpsUrl,
  request,
  verifyProduct,
  createCheckoutSession,
  parseCheckoutUrl,
  getCheckoutSession,
};
