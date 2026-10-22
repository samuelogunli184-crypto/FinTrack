import { useState } from "react";
import { BarChart3, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { getAnalyticsConsent, setAnalyticsConsent } from "../../utils/siteAnalytics";
import "./styles/AnalyticsConsent.css";

export default function AnalyticsConsent() {
  const location = useLocation();
  const [open, setOpen] = useState(() => !getAnalyticsConsent());
  if (location.pathname.startsWith("/admin")) return null;
  return <>
    {open && <aside className="analytics-consent" role="region" aria-label="Optional analytics preferences">
      <span className="analytics-consent-icon"><BarChart3 size={18} /></span>
      <div className="analytics-consent-copy"><strong>Help us improve FinTrack</strong><p>With your permission, we collect anonymous page and button activity. We do not send your name, email, or financial data.</p></div>
      <div className="analytics-consent-actions"><button type="button" className="analytics-decline" onClick={() => { setAnalyticsConsent("denied"); setOpen(false); }}>Decline</button><button type="button" className="analytics-accept" onClick={() => { setAnalyticsConsent("accepted"); setOpen(false); }}>Allow analytics</button></div>
      <button type="button" className="analytics-consent-close" aria-label="Close analytics preferences" onClick={() => setOpen(false)}><X size={16} /></button>
    </aside>}
    {!open && <button type="button" className="analytics-preferences" onClick={() => setOpen(true)}>Privacy choices</button>}
  </>;
}
