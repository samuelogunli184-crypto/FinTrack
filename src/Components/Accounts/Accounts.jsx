import { useEffect, useRef, useState } from "react";
import { Building2, Check, Clock3, LockKeyhole, Plus, Search, ShieldCheck, WalletCards, X } from "lucide-react";
import "./Accounts.css";
import { BANK_CATEGORIES, nigerianBanks } from "../../data/nigerianBanks";

function BankMark({ bank }) {
  const [imageFailed, setImageFailed] = useState(false);
  const initials = bank.name.split(/\s+/).map(word => word[0]).join("").slice(0, 2);

  return (
    <span className="bank-mark">
      {imageFailed || !bank.logo ? (
        <span className="bank-mark-fallback" aria-hidden="true">{initials}</span>
      ) : (
        <img src={bank.logo} alt={bank.name + " logo"} onError={() => setImageFailed(true)} />
      )}
    </span>
  );
}

function Accounts() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedBank, setSelectedBank] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const connectButtonRef = useRef(null);
  const searchRef = useRef(null);

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedBank("");
    setQuery("");
    setCategory("All");
    window.requestAnimationFrame(() => connectButtonRef.current?.focus());
  };

  useEffect(() => {
    if (!isModalOpen) return undefined;
    const onKeyDown = event => { if (event.key === "Escape") closeModal(); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.requestAnimationFrame(() => searchRef.current?.focus());
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isModalOpen]);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleBanks = nigerianBanks.filter(bank => {
    const matchesCategory = category === "All" || bank.category === category;
    const searchableText = [bank.name, ...bank.aliases].join(" ").toLowerCase();
    return matchesCategory && searchableText.includes(normalizedQuery);
  });

  return (
    <div className="accounts-page">
      <header className="accounts-header">
        <div>
          <p className="page-label">CONNECTED FINANCES</p>
          <h1>Connected Accounts</h1>
          <p className="page-subtitle">Manage your linked financial accounts in one place.</p>
        </div>
        <button ref={connectButtonRef} className="connect-account-btn" type="button" onClick={() => setIsModalOpen(true)}>
          <Plus size={17} aria-hidden="true" /> Connect Bank
        </button>
      </header>

      <section className="accounts-overview" aria-label="Account summary">
        <article className="accounts-stat-card"><span>Total connected balance</span><WalletCards size={18} aria-hidden="true" /><strong>₦0.00</strong><small>No connected account balance</small></article>
        <article className="accounts-stat-card"><span>Connected banks</span><Building2 size={18} aria-hidden="true" /><strong>0</strong><small>No banks linked</small></article>
        <article className="accounts-stat-card"><span>Active accounts</span><ShieldCheck size={18} aria-hidden="true" /><strong>0</strong><small>No active connections</small></article>
        <article className="accounts-stat-card"><span>Last synced</span><Clock3 size={18} aria-hidden="true" /><strong className="accounts-stat-na">Never synced</strong><small>Automatic sync is unavailable</small></article>
      </section>

      <section className="accounts-panel" aria-labelledby="connected-banks-title">
        <div className="accounts-panel-header">
          <div><p className="panel-eyebrow">YOUR MONEY</p><h2 id="connected-banks-title">Connected Banks</h2><p>Accounts linked to FinTrack will appear here.</p></div>
          <span className="accounts-count">0 connected</span>
        </div>
        <div className="accounts-empty-state">
          <span className="accounts-empty-icon"><Building2 size={24} aria-hidden="true" /></span>
          <h3>No accounts connected yet</h3>
          <p>Connect a Nigerian bank to see your balances and account activity in one secure place.</p>
          <button className="empty-connect-btn" type="button" onClick={() => setIsModalOpen(true)}><Plus size={16} aria-hidden="true" /> Connect Bank</button>
        </div>
      </section>

      <div className="accounts-security-note"><LockKeyhole size={16} aria-hidden="true" /><span><strong>Bank-grade encryption</strong> keeps your financial information protected. FinTrack never stores your banking credentials.</span></div>

      {isModalOpen && (
        <div className="accounts-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) closeModal(); }}>
          <section className="accounts-modal" role="dialog" aria-modal="true" aria-labelledby="connect-bank-title">
            <div className="modal-header"><div><p className="page-label">SECURE CONNECTION</p><h2 id="connect-bank-title">Connect a Nigerian Bank</h2><p>Choose your institution to get started.</p></div><button className="modal-close" type="button" aria-label="Close bank selection" onClick={closeModal}><X size={19} aria-hidden="true" /></button></div>
            {selectedBank ? (
              <div className="coming-soon-state"><span className="coming-soon-icon"><Check size={22} aria-hidden="true" /></span><h3>{selectedBank} linking is coming soon</h3><p>FinTrack is preparing secure bank connections. No account has been connected and no information has been shared.</p><button className="modal-secondary-btn" type="button" onClick={() => setSelectedBank("")}>Choose another bank</button></div>
            ) : (
              <>
                <div className="bank-filters" role="group" aria-label="Filter banks by category">
                  {BANK_CATEGORIES.map(item => <button key={item} className={category === item ? "bank-filter active" : "bank-filter"} type="button" onClick={() => setCategory(item)}>{item}</button>)}
                </div>
                <label className="bank-search"><Search size={17} aria-hidden="true" /><span className="sr-only">Search banks</span><input ref={searchRef} value={query} onChange={event => setQuery(event.target.value)} placeholder="Search banks (e.g. GTBank, Zenith, OPay...)" /></label>
                <div className="bank-options" role="listbox" aria-label="Nigerian banks">
                  {visibleBanks.length ? visibleBanks.map(bank => <button key={bank.id} className="bank-option" type="button" role="option" onClick={() => setSelectedBank(bank.name)}><BankMark bank={bank} /><span className="bank-option-copy"><span>{bank.name}</span><small>{bank.category}</small></span><span className="bank-option-arrow">›</span></button>) : <p className="no-bank-results">No banks found matching your search.</p>}
                </div>
              </>
            )}
            <div className="modal-security"><LockKeyhole size={16} aria-hidden="true" /><span><strong>Bank-grade security</strong><br />Your credentials are handled securely and are never stored by FinTrack.</span></div>
          </section>
        </div>
      )}
    </div>
  );
}

export default Accounts;
