import { ArrowUpRight, Building2, CircleHelp, Clock3, LockKeyhole, Plus, ShieldCheck, WalletCards } from "lucide-react";
import { Link } from "react-router-dom";
import "./Accounts.css";

function Accounts() {
  return (
    <div className="accounts-page">
      <header className="accounts-header">
        <div>
          <p className="page-label">CONNECTED FINANCES</p>
          <h1>Connected Accounts</h1>
          <p className="page-subtitle">Manage your linked financial accounts in one place.</p>
        </div>
        <button className="connect-account-btn" type="button" disabled title="Bank connections are not available yet">
          <Plus size={17} aria-hidden="true" /> Connect Account
        </button>
      </header>

      <section className="accounts-overview" aria-label="Account summary">
        <article className="accounts-stat-card">
          <span>Total connected balance</span><WalletCards size={18} aria-hidden="true" />
          <strong>—</strong><small>Available when account linking is supported</small>
        </article>
        <article className="accounts-stat-card">
          <span>Connected banks</span><Building2 size={18} aria-hidden="true" />
          <strong>0</strong><small>No banks linked</small>
        </article>
        <article className="accounts-stat-card">
          <span>Active accounts</span><ShieldCheck size={18} aria-hidden="true" />
          <strong>0</strong><small>No active connections</small>
        </article>
        <article className="accounts-stat-card">
          <span>Last synced</span><Clock3 size={18} aria-hidden="true" />
          <strong className="accounts-stat-na">Not available</strong><small>Automatic bank sync is not connected</small>
        </article>
      </section>

      <div className="accounts-content-grid">
        <section className="accounts-panel" aria-labelledby="your-accounts-title">
          <div className="accounts-panel-header">
            <div><h2 id="your-accounts-title">Your accounts</h2><p>Linked banks and wallets will appear here.</p></div>
            <span className="accounts-count">0 connected</span>
          </div>
          <div className="accounts-empty-state">
            <span className="accounts-empty-icon"><Building2 size={22} aria-hidden="true" /></span>
            <h3>No accounts connected yet</h3>
            <p>Bank linking is not available in FinTrack yet. Your manually added transactions remain available on the Transactions page.</p>
            <Link className="accounts-secondary-link" to="/transactions">View transactions <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
        </section>

        <aside className="accounts-support-column" aria-label="Account information">
          <section className="accounts-support-card accounts-connect-card">
            <span className="accounts-support-icon"><Plus size={19} aria-hidden="true" /></span>
            <p className="accounts-card-eyebrow">GET STARTED</p>
            <h2>Connect another account</h2>
            <p>Linking with banks and wallets is not available yet. FinTrack will show supported institutions here when the connection service is ready.</p>
            <button className="accounts-support-action" type="button" disabled><Plus size={16} aria-hidden="true" /> Coming soon</button>
          </section>

          <section className="accounts-support-card accounts-security-card">
            <span className="accounts-support-icon"><LockKeyhole size={19} aria-hidden="true" /></span>
            <p className="accounts-card-eyebrow">PRIVACY</p>
            <h2>Your data stays protected</h2>
            <p>No bank credentials have been provided through this page. Account details will only appear after a supported connection flow is available.</p>
            <div className="accounts-security-footnote"><CircleHelp size={15} aria-hidden="true" /> Manage your FinTrack profile in Settings.</div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default Accounts;
