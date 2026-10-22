const API_ROOT = "https://api.paystack.co";

function getPlanCode(plan, billingInterval) {
  const envKey = { Plus: "PLUS", Pro: "PRO" }[plan];
  const intervalKey = { monthly: "MONTHLY", yearly: "YEARLY" }[billingInterval];
  return envKey && intervalKey ? process.env[`PAYSTACK_PLAN_${envKey}_${intervalKey}`] || "" : "";
}

function expectedPlanAmount(plan, billingInterval, plans) {
  const price = plans[plan]?.prices?.[billingInterval];
  if (!Number.isSafeInteger(price) || price <= 0) throw new Error("Invalid plan price configuration.");
  return price * 100;
}

async function paystackRequest(path, options = {}) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw Object.assign(new Error("Paystack is not configured."), { status: 503 });
  const response = await fetch(`${API_ROOT}${path}`, {
    ...options,
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json", ...options.headers },
  });
  let body;
  try { body = await response.json(); }
  catch { throw new Error("Paystack returned an unreadable response."); }
  if (!response.ok || body.status !== true) throw new Error(body.message || "Paystack request failed.");
  return body.data;
}

async function verifyConfiguredPlan(plan, billingInterval, plans) {
  const code = getPlanCode(plan, billingInterval);
  if (!code) throw Object.assign(new Error(`Paystack plan code is not configured for ${plan} ${billingInterval}.`), { status: 503 });
  const providerPlan = await paystackRequest(`/plan/${encodeURIComponent(code)}`);
  const expectedInterval = billingInterval === "yearly" ? "annually" : "monthly";
  const expectedAmount = expectedPlanAmount(plan, billingInterval, plans);
  if (providerPlan.plan_code !== code || providerPlan.amount !== expectedAmount || providerPlan.currency !== "NGN" || providerPlan.interval !== expectedInterval) {
    throw Object.assign(new Error(`Paystack plan ${code} does not match the FinTrack ${plan} ${billingInterval} amount, currency, or billing interval.`), { status: 503 });
  }
  return { code, amountKobo: expectedAmount };
}

function initializeTransaction(payload) {
  return paystackRequest("/transaction/initialize", { method: "POST", body: JSON.stringify(payload) });
}

function verifyTransaction(reference) {
  return paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
}

module.exports = { getPlanCode, expectedPlanAmount, verifyConfiguredPlan, initializeTransaction, verifyTransaction, paystackRequest };
