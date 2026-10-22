import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import ThemeToggle from "../Theme/ThemeToggle";
import subscriptionPlans from "./subscriptionPlans";
import PaymentTrustMessage from "./PaymentTrustMessage";
import BrandLogo from "../Brand/BrandLogo";
import { apiUrl } from "../../utils/api";
import { getAnalyticsContext, trackSiteEvent } from "../../utils/siteAnalytics";
import "./styles/LandingPage.css";
import "./styles/PlansPage.css";

const PlansPage = ({ isLoggedIn = false }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState("");
  const [checkoutPlan, setCheckoutPlan] = useState("");
  const checkoutInProgress = useRef(false);
  const [billingPeriod, setBillingPeriod] = useState(
    () => searchParams.get("billing") === "yearly" ? "yearly" : "monthly",
  );
  const selectedPlan = subscriptionPlans.some(plan => plan.id === searchParams.get("plan"))
    ? searchParams.get("plan")
    : null;

  const choosePlan = async plan => {
    setStatus("");
    if (plan.id !== "free") trackSiteEvent("upgrade_clicked", "/plans");
    if (!isLoggedIn) {
      const billingQuery = plan.id === "free" ? "" : `&billing=${billingPeriod}`;
      navigate(`/auth?mode=signup&plan=${plan.id}${billingQuery}`);
      return;
    }
    if (plan.id === "free") {
      navigate("/dashboard");
      return;
    }
    if (checkoutInProgress.current) return;
    checkoutInProgress.current = true;
    setCheckoutPlan(plan.id);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(apiUrl("payments/initialize"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ plan: plan.name, billingInterval: billingPeriod, ...getAnalyticsContext() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to start checkout.");
      const checkoutUrl = new URL(data.authorizationUrl);
      if (checkoutUrl.protocol !== "https:" || checkoutUrl.hostname !== "checkout.paystack.com") {
        throw new Error("Paystack returned an invalid checkout URL.");
      }
      window.location.replace(checkoutUrl.toString());
    } catch (error) {
      setStatus(error.message || "Unable to start checkout. Please try again.");
      setCheckoutPlan("");
      checkoutInProgress.current = false;
    }
  };

  return (
    <div className="fintrack-landing plans-page">
      <header className="landing-navbar">
        <div className="landing-container plans-nav-inner">
          <Link to="/" className="home-brand" aria-label="FinTrack home">
            <BrandLogo />
          </Link>
          <div className="plans-nav-actions">
            <ThemeToggle className="landing-theme-toggle" />
            <Link to="/" className="login-link">Back to home</Link>
              {isLoggedIn
                ? <Link to="/dashboard" className="nav-cta">Dashboard</Link>
                : <Link to="/auth?mode=login" className="nav-cta">Log in</Link>}
          </div>
        </div>
      </header>

      <main>
        <section className="pricing-section plans-section" aria-labelledby="plans-title">
          <div className="landing-container">
            <div className="section-heading centered pricing-heading">
              <span className="section-label">FINTRACK PLANS</span>
              <h1 id="plans-title">Find the right plan for your financial goals.</h1>
              <p>Whether you're just getting started or looking for deeper financial intelligence, choose the FinTrack plan that fits your needs.</p>
            </div>

            <div className="billing-controls">
              <div className="billing-toggle" role="group" aria-label="Billing interval">
                <button
                  type="button"
                  className={billingPeriod === "monthly" ? "is-selected" : ""}
                  aria-pressed={billingPeriod === "monthly"}
                  onClick={() => setBillingPeriod("monthly")}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  className={billingPeriod === "yearly" ? "is-selected" : ""}
                  aria-pressed={billingPeriod === "yearly"}
                  onClick={() => setBillingPeriod("yearly")}
                >
                  Yearly <span className="billing-save-badge">Save 2 months</span>
                </button>
              </div>
              <p>{billingPeriod === "yearly" ? "Pay for 10 months upfront and get 12 months of access." : "Choose yearly billing to get 2 months free."}</p>
            </div>

            <div className="pricing-grid plans-grid">
              {subscriptionPlans.map(plan => (
                <article
                  className={`pricing-card${plan.id === "plus" ? " pricing-card-popular" : ""}${selectedPlan === plan.id ? " pricing-card-selected" : ""}`}
                  key={plan.id}
                  aria-labelledby={`plan-${plan.id}-title`}
                >
                  {plan.id === "plus" && <span className="pricing-popular-label">Popular</span>}
                  <div className="pricing-card-heading">
                    <h2 id={`plan-${plan.id}-title`}>{plan.name}</h2>
                    <p>{plan.description}</p>
                  </div>
                  <div className="pricing-price" aria-live="polite" aria-atomic="true">
                    <strong>{"\u20A6"}{billingPeriod === "yearly" ? plan.prices.yearly : plan.prices.monthly}</strong>
                    <span>{plan.id === "free" ? billingPeriod === "yearly" ? "always free" : "/month" : billingPeriod === "yearly" ? "/year" : "/month"}</span>
                  </div>
                  <div className="pricing-yearly-detail" aria-live="polite">
                    {billingPeriod === "yearly" && plan.id !== "free" && (
                      <>
                        <span>≈ {"\u20A6"}{plan.prices.monthlyEquivalent}/month, billed yearly</span>
                        <span className="pricing-free-badge">2 months free</span>
                      </>
                    )}
                  </div>
                  <ul className="pricing-features">
                    {plan.features.map(feature => <li key={feature}>{feature}</li>)}
                  </ul>
                  <button
                    type="button"
                    className={`pricing-button ${plan.id === "plus" ? "primary-button" : "secondary-button"}`}
                    aria-label={`${plan.id === "free" ? "Get Started Free" : `Choose ${plan.name}`}`}
                    onClick={() => choosePlan(plan)}
                    disabled={Boolean(checkoutPlan)}
                  >
                    {checkoutPlan === plan.id ? "Connecting to Paystack…" : plan.id === "free" ? "Get Started Free" : `Choose ${plan.name}`}
                  </button>
                </article>
              ))}
            </div>

            <PaymentTrustMessage />
            {isLoggedIn && <p className="plans-availability-note">Paid plan access begins only after Paystack confirms your payment.</p>}
            {status && <p className="pricing-status" role="status">{status}</p>}
          </div>
        </section>
      </main>
    </div>
  );
};

export default PlansPage;
