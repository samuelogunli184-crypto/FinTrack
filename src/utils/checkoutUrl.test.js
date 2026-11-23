import assert from "node:assert/strict";
import test from "node:test";
import {
  PRODUCTION_CHECKOUT_HOST,
  SANDBOX_CHECKOUT_HOST,
  isValidCheckoutUrl,
} from "./checkoutUrl.js";

const sandboxUrl = `https://${SANDBOX_CHECKOUT_HOST}/c/sandbox-token`;
const productionUrl = `https://${PRODUCTION_CHECKOUT_HOST}/c/live-token`;

test("accepts sandbox checkout URLs in sandbox mode", () => {
  assert.equal(isValidCheckoutUrl(sandboxUrl, SANDBOX_CHECKOUT_HOST), true);
});

test("accepts live checkout URLs in live mode", () => {
  assert.equal(isValidCheckoutUrl(productionUrl, PRODUCTION_CHECKOUT_HOST), true);
});

test("rejects a sandbox URL when live is expected", () => {
  assert.equal(isValidCheckoutUrl(sandboxUrl, PRODUCTION_CHECKOUT_HOST), false);
});

test("rejects a live URL when sandbox is expected", () => {
  assert.equal(isValidCheckoutUrl(productionUrl, SANDBOX_CHECKOUT_HOST), false);
});

test("rejects HTTP checkout URLs", () => {
  assert.equal(isValidCheckoutUrl(`http://${SANDBOX_CHECKOUT_HOST}/c/token`), false);
});

test("rejects unrelated checkout hosts", () => {
  assert.equal(isValidCheckoutUrl("https://example.com/c/token"), false);
});

test("rejects malformed checkout URLs", () => {
  assert.equal(isValidCheckoutUrl("not a URL"), false);
  assert.equal(isValidCheckoutUrl(""), false);
  assert.equal(isValidCheckoutUrl(undefined), false);
});

test("rejects unexpected ports", () => {
  assert.equal(isValidCheckoutUrl(`https://${SANDBOX_CHECKOUT_HOST}:8443/c/token`), false);
});

test("rejects sandbox checkout URLs containing a username", () => {
  assert.equal(isValidCheckoutUrl(`https://user@${SANDBOX_CHECKOUT_HOST}/c/token`, SANDBOX_CHECKOUT_HOST), false);
});

test("rejects production checkout URLs containing a username", () => {
  assert.equal(isValidCheckoutUrl(`https://user@${PRODUCTION_CHECKOUT_HOST}/c/token`, PRODUCTION_CHECKOUT_HOST), false);
});

test("rejects checkout URLs containing a username and password", () => {
  assert.equal(isValidCheckoutUrl(`https://user:password@${SANDBOX_CHECKOUT_HOST}/c/token`, SANDBOX_CHECKOUT_HOST), false);
});

test("rejects missing or malformed checkout paths", () => {
  assert.equal(isValidCheckoutUrl(`https://${SANDBOX_CHECKOUT_HOST}`), false);
  assert.equal(isValidCheckoutUrl(`https://${SANDBOX_CHECKOUT_HOST}/checkout/token`), false);
  assert.equal(isValidCheckoutUrl(`https://${SANDBOX_CHECKOUT_HOST}/c/`), false);
  assert.equal(isValidCheckoutUrl(`https://${SANDBOX_CHECKOUT_HOST}/c/a/b`), false);
});

