export const SANDBOX_CHECKOUT_HOST = "sandbox-checkout.bachs.io";
export const PRODUCTION_CHECKOUT_HOST = "checkout.bachs.io";

const CHECKOUT_HOSTS = new Set([
  SANDBOX_CHECKOUT_HOST,
  PRODUCTION_CHECKOUT_HOST,
]);

export function isValidCheckoutUrl(value, expectedHostname) {
  if (typeof value !== "string" || !value) return false;

  try {
    const url = new URL(value);
    const hostname = expectedHostname || url.hostname;

    return url.protocol === "https:"
      && !url.username
      && !url.password
      && CHECKOUT_HOSTS.has(hostname)
      && url.hostname === hostname
      && !url.port
      && /^\/c\/[^/]+$/.test(url.pathname);
  } catch {
    return false;
  }
}

