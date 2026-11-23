import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { apiUrl } from "../../utils/api";
import { getAnalyticsContext } from "../../utils/siteAnalytics";
import ThemeToggle from "../Theme/ThemeToggle";
import BrandLogo from "../Brand/BrandLogo";
import "./styles/PaymentCallback.css";

const PaymentCheckout = () => {
  const [searchParams] = useSearchParams();
  const planId = searchParams.get("plan");
  const billingInterval = searchParams.get("billing");
  const plan = { plus: "Plus", pro: "Pro" }[planId];
  const token = localStorage.getItem("token");
  const validationError = !plan || !["monthly", "yearly"].includes(billingInterval)
    ? "Choose a valid paid plan to continue."
    : !token
      ? "Your sign-in session expired. Please sign in and choose your plan again."
      : "";
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const checkoutPromise = useRef(null);

  useEffect(() => {
    if (checkoutPromise.current) return;
    if (validationError) return;

    checkoutPromise.current = (async () => {
      const response = await fetch(apiUrl("payments/initialize"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ plan, billingInterval, ...getAnalyticsContext() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to start checkout.");
      const checkoutUrl = new URL(data.authorizationUrl);
      if (checkoutUrl.protocol !== "https:" || checkoutUrl.hostname !== "checkout.bachs.io") {
        throw new Error("Bachs returned an invalid checkout URL.");
      }
      return checkoutUrl.toString();
    })();

    checkoutPromise.current
      .then(url => window.location.replace(url))
      .catch(reason => setError(reason.message || "Unable to start checkout. Please try again."));
  }, [attempt, billingInterval, plan, planId, token, validationError]);

  const retry = () => {
    checkoutPromise.current = null;
    setError("");
    setAttempt(value => value + 1);
  };

  return (
    <main className="payment-result-page">
      <div className="payment-result-top"><Link to="/" className="payment-result-brand" aria-label="FinTrack home"><BrandLogo /></Link><ThemeToggle className="payment-result-theme" /></div>
      <section className={`payment-result-card ${error || validationError ? "is-failed" : "is-loading"}`} aria-live="polite" aria-busy={!error && !validationError}>
        <div className="payment-result-icon">
          {error ? <AlertCircle size={28} aria-hidden="true" /> : <LoaderCircle size={28} className="payment-result-spin" aria-hidden="true" />}
        </div>
        <p className="payment-result-eyebrow">BACHS SECURE CHECKOUT</p>
        <h1>{error || validationError ? "Checkout could not start" : "Preparing your secure checkout"}</h1>
        <p className="payment-result-message">{error || validationError || `Opening Bachs checkout for your ${planId === "plus" ? "Plus" : "Pro"} ${billingInterval} plan.`}</p>
        {(error || validationError) && <div className="payment-result-actions">
          <button type="button" className="payment-result-primary" onClick={retry}>Try again</button>
          <Link to={`/plans?plan=${planId || "plus"}&billing=${billingInterval || "monthly"}`} className="payment-result-secondary">Return to plans</Link>
          <Link to="/dashboard" className="payment-result-secondary">Go to dashboard</Link>
        </div>}
        <p className="payment-result-footnote">Your paid access starts after Bachs confirms the payment.</p>
      </section>
    </main>
  );
};

export default PaymentCheckout;
