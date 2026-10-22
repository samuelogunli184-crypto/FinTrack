import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowRight, CheckCircle2, Clock3, LoaderCircle, XCircle } from "lucide-react";
import ThemeToggle from "../Theme/ThemeToggle";
import BrandLogo from "../Brand/BrandLogo";
import { apiUrl } from "../../utils/api";
import "./styles/PaymentCallback.css";

function moneyFromKobo(amountKobo, currency = "NGN") {
  if (!Number.isFinite(amountKobo)) return "Not available";
  return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 0 }).format(amountKobo / 100);
}

const PaymentCallback = ({ onGoToDashboard }) => {
  const [searchParams] = useSearchParams();
  const callbackReferences = [...searchParams.getAll("reference"), ...searchParams.getAll("trxref")].filter(Boolean);
  const distinctReferences = [...new Set(callbackReferences)];
  const referenceMismatch = distinctReferences.length > 1;
  const reference = referenceMismatch ? "" : distinctReferences[0] || "";
  const cancellationIndicated = ["cancelled", "canceled"].includes(searchParams.get("status")?.toLowerCase());
  const cancelled = cancellationIndicated && !reference;
  const [retryCount, setRetryCount] = useState(0);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");
  const dashboardLinkRef = useRef(null);
  const [result, setResult] = useState(() => cancelled
    ? { state: "cancelled", message: "Checkout was cancelled. Your account has not been upgraded." }
    : referenceMismatch
      ? { state: "failed", message: "The payment return link contains conflicting transaction references, so it cannot be verified." }
      : !reference
      ? { state: "failed", message: "This return link does not include a payment reference, so we can’t verify a payment." }
      : !localStorage.getItem("token")
        ? { state: "failed", message: "Sign in to the FinTrack account used at checkout to verify this payment." }
        : { state: "loading", message: "We’re checking the transaction directly with Paystack." });

  const verify = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) return { state: "failed", message: "Sign in to the FinTrack account used at checkout to verify this payment." };
    try {
      const response = await fetch(apiUrl(`payments/verify/${encodeURIComponent(reference)}`), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.status === "success" && response.ok && data.payment && data.subscription) {
        return { state: "success", payment: data.payment, subscription: data.subscription, message: "Paystack confirmed your payment and FinTrack activated your subscription." };
      } else if (response.status >= 500) {
        return { state: "retryable", message: "Verification is temporarily unavailable. No plan access was changed. Please try again." };
      } else if (data.status === "failed") {
        return { state: "failed", message: "Paystack did not complete this payment. Your current plan and access remain unchanged." };
      } else if (data.status === "cancelled") {
        return { state: "cancelled", message: "Checkout was cancelled before payment completed. Your current plan and access remain unchanged." };
      } else if (data.status === "pending") {
        return { state: "pending", message: "Paystack has not confirmed this transaction yet. We have not changed your plan." };
      } else if ([401, 403].includes(response.status)) {
        return { state: "failed", message: "Sign in to the FinTrack account used at checkout to verify this payment." };
      } else {
        return { state: "retryable", message: data.message || "We couldn’t reach a final verification result. No plan access was changed." };
      }
    } catch {
      console.error("Payment verification request failed.");
      return { state: "retryable", message: "Verification is temporarily unavailable. No plan access was changed. Please try again." };
    }
  }, [reference]);

  useEffect(() => {
    if (cancelled || referenceMismatch || !reference) return undefined;
    let active = true;
    verify().then(nextResult => { if (active) setResult(nextResult); });
    return () => { active = false; };
  }, [cancelled, reference, referenceMismatch, retryCount, verify]);

  useEffect(() => {
    if (result.state === "success") dashboardLinkRef.current?.focus();
  }, [result.state]);

  const goToDashboard = async () => {
    setDashboardLoading(true);
    setDashboardError("");
    try {
      await onGoToDashboard();
    } catch (error) {
      setDashboardError(error.message || "We couldn’t open your dashboard. Please try again.");
    } finally {
      setDashboardLoading(false);
    }
  };

  const statePresentation = {
    loading: { icon: LoaderCircle, title: "Verifying your payment...", tone: "loading" },
    pending: { icon: Clock3, title: "Payment is still processing", tone: "pending" },
    retryable: { icon: AlertCircle, title: "We couldn’t verify your payment yet", tone: "pending" },
    failed: { icon: AlertCircle, title: "We couldn’t confirm this payment", tone: "failed" },
    cancelled: { icon: XCircle, title: "Checkout cancelled", tone: "cancelled" },
    success: { icon: CheckCircle2, title: "Payment verified successfully!", tone: "success" },
  }[result.state];
  const StatusIcon = statePresentation.icon;

  return (
    <main className="payment-result-page">
      <div className="payment-result-top"><Link to="/" className="payment-result-brand" aria-label="FinTrack home"><BrandLogo /></Link><ThemeToggle className="payment-result-theme" /></div>
      {result.state === "success" && <div className="payment-success-backdrop" aria-hidden="true" />}
      <section className={`payment-result-card is-${statePresentation.tone}${result.state === "success" ? " payment-success-modal" : ""}`} aria-live="polite" aria-busy={result.state === "loading"} {...(result.state === "success" ? { role: "dialog", "aria-modal": "true", "aria-labelledby": "payment-success-title" } : {})}>
        <div className="payment-result-orb" aria-hidden="true" />
        <div className="payment-result-icon"><StatusIcon size={28} className={result.state === "loading" ? "payment-result-spin" : ""} aria-hidden="true" /></div>
        <p className="payment-result-eyebrow">{result.state === "success" ? "PAYMENT CONFIRMATION" : "PAYSTACK CHECKOUT"}</p>
        <h1 id={result.state === "success" ? "payment-success-title" : undefined}>{result.state === "success" ? "Payment Successful" : statePresentation.title}</h1>
        <p className="payment-result-message">{result.state === "success" ? "Your payment has been verified and your subscription is ready." : result.message}</p>

        {result.state === "success" && <div className="payment-result-details payment-success-receipt">
          <div className="payment-receipt-row payment-reference"><span>Payment ID</span><strong>{result.payment.reference}</strong></div>
          <div className="payment-receipt-row"><span>Subscription Plan</span><strong>{result.payment.plan}</strong></div>
          {result.payment.billingInterval && <div className="payment-receipt-row"><span>Billing Cycle</span><strong>{result.payment.billingInterval === "yearly" ? "Yearly" : "Monthly"}</strong></div>}
          <div className="payment-receipt-row"><span>Amount Paid</span><strong>{moneyFromKobo(result.payment.amountKobo, result.payment.currency)}</strong></div>
          <div className="payment-receipt-row"><span>Payment Status</span><strong className="payment-receipt-status">Verified</strong></div>
        </div>}

        {result.state === "success"
          ? <button ref={dashboardLinkRef} type="button" onClick={goToDashboard} disabled={dashboardLoading} className="payment-result-primary">{dashboardLoading ? "Checking your session..." : "Go to Dashboard"} <ArrowRight size={17} /></button>
          : <div className="payment-result-actions">
            {(result.state === "pending" || result.state === "retryable") && reference && <button type="button" className="payment-result-primary" onClick={() => { setResult({ state: "loading", message: "We’re checking the transaction directly with Paystack." }); setRetryCount(count => count + 1); }}>Retry verification <ArrowRight size={17} /></button>}
            <Link to="/plans" className="payment-result-secondary">Return to plans</Link>
            {(result.state === "cancelled" || result.state === "success") && <Link to="/dashboard" className="payment-result-secondary">Go to dashboard</Link>}
          </div>}
        {dashboardError && <p className="payment-result-dashboard-error" role="alert">{dashboardError}</p>}
        <p className="payment-result-footnote">FinTrack updates paid access only after server verification.</p>
      </section>
    </main>
  );
};

export default PaymentCallback;
