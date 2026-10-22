import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import LandingPage from "./Components/pages/LandingPage";
import PlansPage from "./Components/pages/PlansPage";
import Auth from "./Components/Auth/Auth";
import Layout from "./Components/Layout/Layout";
import Dashboard from "./Components/Dashboard/Dashboard";
import Transactions from "./Components/Transactions/Transactions";
import Accounts from "./Components/Accounts/Accounts";
import Insights from "./Components/Insights/Insights";
import Settings from "./Components/Settings/Settings";
import Admin from "./Components/Admin/Admin";
import PaymentCallback from "./Components/pages/PaymentCallback";
import PaymentCheckout from "./Components/pages/PaymentCheckout";
import { clearStaleUserIdentity, clearUserAuthState } from "./utils/authStorage";
import { apiUrl } from "./utils/api";
import AnalyticsConsent from "./Components/pages/AnalyticsConsent";
import { getAnalyticsConsent, trackSiteEvent } from "./utils/siteAnalytics";

function SiteAnalyticsTracker() {
  const location = useLocation();
  const [consent, setConsent] = useState(getAnalyticsConsent);
  useEffect(() => {
    const updateConsent = event => setConsent(event.detail || getAnalyticsConsent());
    window.addEventListener("fintrack-analytics-consent", updateConsent);
    return () => window.removeEventListener("fintrack-analytics-consent", updateConsent);
  }, []);
  useEffect(() => {
    if (location.pathname.startsWith("/admin")) return;
    trackSiteEvent("page_view", location.pathname);
    if (location.pathname === "/plans") trackSiteEvent("pricing_viewed", "/plans");
  }, [location.pathname, consent]);
  return <AnalyticsConsent />;
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const authQuery = new URLSearchParams(location.search);
  const paidSignupRequested = ["plus", "pro"].includes(authQuery.get("plan")) && ["monthly", "yearly"].includes(authQuery.get("billing"));
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      setCheckingAuth(true);
      setIsLoggedIn(false);
      setCurrentUser(null);
      const token = localStorage.getItem("token");
      if (!token) {
        clearStaleUserIdentity();
        if (active) setCheckingAuth(false);
        return;
      }
      try {
        const response = await fetch(apiUrl("auth/me"), { headers: { Authorization: `Bearer ${token}` } });
        if (response.status === 401 || response.status === 403 || response.status === 404) {
          clearUserAuthState();
          return;
        }
        if (!response.ok) throw new Error("Unable to verify authentication");
        const data = await response.json();
        if (active && localStorage.getItem("token") === token) {
          setCurrentUser(data.user);
          setIsLoggedIn(true);
          localStorage.setItem("user", JSON.stringify(data.user));
        }
      } catch (error) {
        console.error("Authentication check failed:", error);
      } finally {
        if (active) setCheckingAuth(false);
      }
    };
    loadSession();
    const onStorage = event => {
      if (event.key === "token") loadSession();
    };
    window.addEventListener("storage", onStorage);
    return () => { active = false; window.removeEventListener("storage", onStorage); };
  }, []);
  const handleLogin = (user, destination = "/dashboard") => {
    clearStaleUserIdentity();
    localStorage.setItem("user", JSON.stringify(user));
    setCurrentUser(user);
    setIsLoggedIn(true);
    // Navigate directly to the resolved destination after the session is saved.
    navigate(destination, { replace: true });
  };
  const handleCallbackDashboard = async () => {
    const token = localStorage.getItem("token");
    if (!token) throw new Error("Your sign-in session is unavailable. Please sign in before opening the dashboard.");
    const response = await fetch(apiUrl("auth/me"), { headers: { Authorization: ["Bearer", token].join(" ") } });
    if ([401, 403, 404].includes(response.status)) {
      clearUserAuthState();
      setIsLoggedIn(false);
      setCurrentUser(null);
      throw new Error("Your sign-in session could not be confirmed. Please sign in before opening the dashboard.");
    }
    if (!response.ok) throw new Error("We couldn’t confirm your session. Please try again.");
    const data = await response.json();
    if (!data.user || localStorage.getItem("token") !== token) {
      throw new Error("Your sign-in session changed. Please try again.");
    }
    handleLogin(data.user);
  };
  const handleLogout = () => {
    clearUserAuthState();
    setIsLoggedIn(false);
    setCurrentUser(null);
    window.location.replace("/");
  };
  if (checkingAuth) return null;
  return <><SiteAnalyticsTracker /><Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/plans" element={<PlansPage isLoggedIn={isLoggedIn} />} />
    <Route path="/auth" element={isLoggedIn ? <Navigate to={paidSignupRequested ? `/payment/checkout${location.search}` : "/dashboard"} replace /> : <Auth onLogin={handleLogin} />} />
    <Route path="/admin/*" element={<Admin />} />
    <Route path="/payment/callback" element={<PaymentCallback key={location.search} onGoToDashboard={handleCallbackDashboard} />} />
    {isLoggedIn ? (
      <>
        <Route path="/payment/checkout" element={<PaymentCheckout key={location.search} />} />
        <Route element={<Layout handleLogout={handleLogout} currentUser={currentUser} />}>
          <Route path="/dashboard" element={<Dashboard key={String(currentUser?._id || currentUser?.id || "current-user")} currentUser={currentUser} handleLogout={handleLogout} />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/accounts" element={<Accounts />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </>
    ) : (
      <Route path="/*" element={<Navigate to={location.pathname === "/payment/checkout" ? `/auth?mode=signup${location.search}` : "/auth"} replace />} />
    )}
  </Routes></>;
}

export default App;
