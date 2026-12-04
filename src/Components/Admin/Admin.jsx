import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  ChevronDown,
  CreditCard,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings as SettingsIcon,
  Shield,
  Trash2,
  UserRound,
  Users,
  X,
  Globe2,
  WalletCards,
  ReceiptText,
  Bot,
  Server,
  PanelLeftClose,
} from "lucide-react";
import "./Admin.css";
import ThemeToggle from "../Theme/ThemeToggle";
import { apiUrl } from "../../utils/api";
import BrandLogo from "../Brand/BrandLogo";
import "./AdminBrand.css";

const API = apiUrl("admin");
const call = async (url, options = {}) => {
  const response = await fetch(`${API}${url}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (response.status === 401 && url !== "/login" && url !== "/logout")
    window.dispatchEvent(new Event("fintrack-admin-session-expired"));
  const body = await response.json();
  if (!response.ok) throw new Error(body.message || "Request failed");
  return body;
};

function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await call("/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onLogin(data.user);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="admin-login">
      <form className="admin-login-card" onSubmit={submit}>
        <BrandLogo className="admin-login-logo" />
        <p className="admin-eyebrow">FINTRACK CONTROL CENTER</p>
        <h1>Administrator sign in</h1>
        <p className="admin-muted">Use an authorized administrator account.</p>
        <label>
          Email
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Password
          <span className="admin-password-field">
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="admin-password-toggle"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>
        {error && (
          <div className="admin-error" role="alert">
            {error}
          </div>
        )}
        <button className="admin-primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in securely"}
        </button>
        <Link to="/" className="admin-back">
          Back to FinTrack
        </Link>
      </form>
    </main>
  );
}

function AdminShell({ user, onLogout, onUserUpdated }) {
  const nav = [
    { label: "Overview", path: "/admin", icon: LayoutDashboard },
    { label: "Site Analytics", path: "/admin/analytics", icon: Globe2 },
    { label: "Users", path: "/admin/users", icon: Users },
    {
      label: "Subscriptions & Plans",
      path: "/admin/subscriptions",
      icon: WalletCards,
    },
    { label: "Finance & Revenue", path: "/admin/revenue", icon: CreditCard },
    {
      label: "Transactions & Payments",
      path: "/admin/payments",
      icon: ReceiptText,
    },
    { label: "AI Usage", path: "/admin/ai-usage", icon: Bot },
    { label: "Bank Connections", path: "/admin/banks", icon: Building2 },
    { label: "System & Security", path: "/admin/system", icon: Server },
    { label: "Settings", path: "/admin/settings", icon: SettingsIcon },
  ];
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const profileButtonRef = useRef(null);
  useEffect(() => {
    if (!profileOpen) return undefined;
    const focusable = () =>
      profileRef.current?.querySelectorAll("button:not(:disabled), a[href]");
    focusable()?.[0]?.focus();
    const handleKeys = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        profileButtonRef.current?.focus();
      }
      if (event.key === "Tab") {
        const items = focusable();
        if (!items?.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeys);
    return () => document.removeEventListener("keydown", handleKeys);
  }, [profileOpen]);
  const logout = async () => {
    setProfileOpen(false);
    try {
      await call("/logout", { method: "POST" });
    } finally {
      onLogout();
      navigate("/admin/login", { replace: true });
    }
  };
  const isSelected = (path) =>
    path === "/admin"
      ? location.pathname === path
      : location.pathname === path || location.pathname.startsWith(`${path}/`);
  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar${mobileNavOpen ? " mobile-open" : ""}`}>
        <Link
          to="/admin"
          className="admin-brand"
          onClick={() => setMobileNavOpen(false)}
        >
          <BrandLogo />
          <span className="admin-brand-label">
            <small>ADMIN</small>
          </span>
        </Link>
        <nav aria-label="Admin navigation">
          {nav.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              aria-current={isSelected(item.path) ? "page" : undefined}
              className={isSelected(item.path) ? "selected" : ""}
              onClick={() => setMobileNavOpen(false)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <button className="admin-logout" onClick={logout}>
          <LogOut size={17} />
          Sign out
        </button>
      </aside>
      {mobileNavOpen && (
        <button
          className="admin-nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <main className="admin-main">
        <header className="admin-top">
          <button
            type="button"
            className="admin-mobile-menu"
            aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((value) => !value)}
          >
            {mobileNavOpen ? <PanelLeftClose size={19} /> : <Menu size={19} />}
          </button>
          <ThemeToggle className="admin-theme-toggle" />
          <button
            ref={profileButtonRef}
            type="button"
            className="admin-profile-trigger"
            aria-label={`Open profile for ${user?.name || user?.email}`}
            aria-haspopup="dialog"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen(true)}
          >
            <span className="admin-avatar">
              {(user?.name || "A").slice(0, 1).toUpperCase()}
            </span>
            <span className="admin-profile-trigger-info">
              <strong>{user?.name || "Administrator"}</strong>
              <small>{user?.email}</small>
            </span>
            <ChevronDown size={16} />
          </button>
        </header>
        <div className="admin-content">
          <Routes>
            <Route index element={<Overview />} />
            <Route path="analytics" element={<SiteAnalyticsPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="subscriptions" element={<SubscriptionsPage />} />
            <Route path="revenue" element={<RevenuePage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="ai-usage" element={<IntegrationPage kind="ai" />} />
            <Route path="banks" element={<IntegrationPage kind="banks" />} />
            <Route path="system" element={<SystemPage />} />
            <Route path="health" element={<HealthPage />} />
            <Route path="audit" element={<AuditPage />} />
            <Route path="usage" element={<UsagePage />} />
            <Route
              path="settings"
              element={
                <AdminSettings user={user} onUserUpdated={onUserUpdated} />
              }
            />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
        {profileOpen && (
          <div
            className="admin-profile-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setProfileOpen(false);
            }}
          >
            <section
              className="admin-profile-modal"
              ref={profileRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-profile-title"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                className="admin-profile-close"
                type="button"
                aria-label="Close profile"
                onClick={() => setProfileOpen(false)}
              >
                <X size={18} />
              </button>
              <div className="admin-profile-modal-heading">
                <span className="admin-profile-large-avatar">
                  {(user?.name || "A").slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <p className="admin-eyebrow">ADMINISTRATOR ACCOUNT</p>
                  <h2 id="admin-profile-title">
                    {user?.name || "Administrator"}
                  </h2>
                  <p>{user?.email}</p>
                </div>
              </div>
              <div className="admin-profile-facts">
                <div>
                  <span>Access</span>
                  <strong>Administrator</strong>
                </div>
                <div>
                  <span>Account status</span>
                  <strong className="profile-active-status">Active</strong>
                </div>
              </div>
              <Link
                className="admin-profile-action"
                to="/admin/settings"
                onClick={() => setProfileOpen(false)}
              >
                <SettingsIcon size={17} />
                <span>
                  <strong>Admin settings</strong>
                  <small>Manage profile and security</small>
                </span>
                <ChevronDown size={16} />
              </Link>
              <button
                className="admin-profile-logout"
                type="button"
                onClick={logout}
              >
                <LogOut size={17} />
                Log out
              </button>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

function Overview() {
  const [days, setDays] = useState(30);
  const [interval, setInterval] = useState("day");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      setData(await call(`/overview?days=${days}&interval=${interval}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [days, interval]);
  // Data loading is an external synchronization; load owns request/loading state.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    load();
  }, [load]);
  const metrics = data?.metrics;
  return (
    <>
      <PageHeading
        kicker="OVERVIEW"
        title="Platform overview"
        description="A live view of user growth and product activity."
        controls={
          <div className="admin-chart-controls">
            <select
              aria-label="Date range"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 12 months</option>
              <option value={1825}>Last 5 years</option>
            </select>
            <select
              aria-label="Chart interval"
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
            >
              <option value="day">Daily</option>
              <option value="week">Weekly</option>
              <option value="month">Monthly</option>
              <option value="year">Yearly</option>
            </select>
          </div>
        }
      />
      {error && <ErrorBox message={error} retry={load} />}
      {busy && !data ? (
        <div className="admin-loading">Loading platform metrics…</div>
      ) : (
        metrics && (
          <>
            <div className="admin-metrics admin-overview-metrics">
              <Metric
                title="Registered users"
                value={metrics.totalUsers}
                icon={Users}
              />
              <Metric
                title={`New users · ${days}d`}
                value={metrics.newUsers}
                icon={Activity}
              />
              <Metric
                title="Active · rolling 24h"
                value={metrics.activeDaily}
                icon={BarChart3}
              />
              <Metric
                title="Current paid subscribers"
                value={metrics.plans.Plus + metrics.plans.Pro}
                icon={CreditCard}
              />
              <Metric
                title="Verified gross revenue"
                value={formatNaira(metrics.verifiedRevenueKobo)}
                icon={WalletCards}
              />
            </div>
            {metrics.failedPayments > 0 && (
              <div className="admin-alert-banner">
                <AlertTriangle size={17} />
                <span>
                  <strong>
                    {metrics.failedPayments} failed or review payments
                  </strong>{" "}
                  created during this period need attention.
                </span>
                <Link to="/admin/payments?status=failed">Review payments</Link>
              </div>
            )}
            <div className="admin-grid">
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>User growth</h2>
                    <p>New registrations · {interval} intervals</p>
                  </div>
                </div>
                <SimpleBars rows={data.charts.signups} interval={interval} />
              </section>
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Active users</h2>
                    <p>
                      Unique users with successful recorded activity per
                      interval
                    </p>
                  </div>
                </div>
                <SimpleBars
                  rows={data.charts.activity}
                  interval={interval}
                  active
                />
              </section>
            </div>
            <div className="admin-overview-bottom">
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Current plan distribution</h2>
                    <p>Active, unexpired entitlements</p>
                  </div>
                  <Link to="/admin/subscriptions">Details</Link>
                </div>
                <div className="plan-list">
                  {Object.entries(metrics.plans).map(([plan, count]) => (
                    <div key={plan}>
                      <span>{plan}</span>
                      <strong>{Number(count).toLocaleString()}</strong>
                      <i
                        style={{
                          width: `${metrics.totalUsers ? (count / metrics.totalUsers) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  ))}
                </div>
              </section>
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Integration status</h2>
                    <p>Current data availability</p>
                  </div>
                </div>
                <div className="admin-feature-list">
                  <div>
                    <span>Site analytics</span>
                    <strong>Tracking setup pending</strong>
                  </div>
                  <div>
                    <span>AI usage</span>
                    <strong>Not configured</strong>
                  </div>
                  <div>
                    <span>Bank sync</span>
                    <strong>Not configured</strong>
                  </div>
                </div>
              </section>
            </div>
            <section className="admin-card">
              <div className="admin-card-heading">
                <div>
                  <h2>Recent activity</h2>
                  <p>Latest recorded user events</p>
                </div>
              </div>
              {data.recentEvents.length ? (
                <div className="admin-event-list">
                  {data.recentEvents.map((event, i) => (
                    <div key={`${event._id || event.createdAt}-${i}`}>
                      <span className={`event-dot ${event.outcome}`} />
                      <strong>{event.event}</strong>
                      <small>
                        {event.feature} ·{" "}
                        {new Date(event.createdAt).toLocaleString()}
                      </small>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty>No events recorded yet.</Empty>
              )}
            </section>
          </>
        )
      )}
    </>
  );
}

function SimpleBars({ rows = [], interval = "day", active = false }) {
  const max = Math.max(...rows.map((row) => row.count), 1);
  const label = (value) => {
    const date = new Date(value);
    return interval === "year"
      ? String(date.getUTCFullYear())
      : interval === "month"
        ? date.toLocaleDateString(undefined, {
            month: "short",
            year: "2-digit",
            timeZone: "UTC",
          })
        : date.toLocaleDateString(undefined, {
            month: "numeric",
            day: "numeric",
            timeZone: "UTC",
          });
  };
  return rows.length ? (
    <div className="admin-bars">
      {rows.map((row) => (
        <div key={row._id} title={`${label(row._id)}: ${row.count}`}>
          <i
            className={active ? "active-users-bar" : ""}
            style={{ height: `${Math.max(3, (row.count / max) * 100)}%` }}
          />
          <small>{label(row._id)}</small>
        </div>
      ))}
    </div>
  ) : (
    <Empty>
      {active
        ? "No active users recorded in this range."
        : "No registrations in this range."}
    </Empty>
  );
}
function Metric({
  title,
  value,
  icon: Icon,
  unavailable = false,
  caption = "Live database data",
}) {
  const display =
    typeof value === "number" ? value.toLocaleString() : (value ?? 0);
  return (
    <article className={`admin-metric${unavailable ? " unavailable" : ""}`}>
      <div>
        <span>{title}</span>
        <Icon size={18} />
      </div>
      <strong
        className={
          typeof display === "string" && display.length > 12
            ? "admin-metric-value"
            : ""
        }
      >
        {unavailable ? "Unavailable" : display}
      </strong>
      <small>{unavailable ? "Data source not configured" : caption}</small>
    </article>
  );
}
function PageHeading({ kicker, title, description, controls }) {
  return (
    <div className="admin-heading">
      <div>
        <p className="admin-eyebrow">{kicker}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {controls}
    </div>
  );
}
function Empty({ children }) {
  return <div className="admin-empty">{children}</div>;
}
function ErrorBox({ message, retry }) {
  return (
    <div className="admin-error admin-wide" role="alert">
      <AlertTriangle size={17} />
      {message}
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  );
}
function SystemPage() {
  return (
    <>
      <PageHeading
        kicker="OPERATIONS"
        title="System & Security"
        description="Integration health and recorded administrator security events."
      />
      <div className="admin-grid">
        <section className="admin-card">
          <div className="admin-card-heading">
            <div>
              <h2>Service health</h2>
              <p>
                Current database, payments, analytics, AI, and bank integration
                state.
              </p>
            </div>
          </div>
          <HealthPage compact />
        </section>
        <section className="admin-card">
          <div className="admin-card-heading">
            <div>
              <h2>Administrator audit log</h2>
              <p>Recorded admin sign-ins and account changes.</p>
            </div>
          </div>
          <AuditPage compact />
        </section>
      </div>
    </>
  );
}

function UsersPage() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [accountStatus, setAccountStatus] = useState("");
  const [registrationDays, setRegistrationDays] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const deleteModalRef = useRef(null);
  const load = useCallback(async () => {
    try {
      setError("");
      setData(
        await call(
          `/users?page=${page}&search=${encodeURIComponent(query)}${filter ? `&plan=${filter}` : ""}${accountStatus ? `&status=${accountStatus}` : ""}${registrationDays ? `&days=${registrationDays}` : ""}`,
        ),
      );
    } catch (err) {
      setError(err.message);
    }
  }, [page, query, filter, accountStatus, registrationDays]);
  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);
  const deleteSelected = async () => {
    if (!selectedUser || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const result = await call(`/users/${selectedUser._id}`, {
        method: "DELETE",
      });
      setNotice(result.message);
      setSelectedUser(null);
      await load();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  };
  useEffect(() => {
    if (!selectedUser) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !deleting) {
        setSelectedUser(null);
        setDeleteError("");
      }
      if (event.key === "Tab") {
        const items = deleteModalRef.current?.querySelectorAll(
          "button:not(:disabled)",
        );
        if (!items?.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectedUser, deleting]);
  return (
    <>
      <PageHeading
        kicker="PEOPLE"
        title="Users"
        description="Search accounts and review account roles, current plans, and subscription periods."
        controls={
          <label className="admin-search">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => {
                setPage(1);
                setQuery(event.target.value);
              }}
              placeholder="Search name or email"
            />
          </label>
        }
      />
      <div className="admin-toolbar">
        <div className="admin-table-filters">
          <select
            value={filter}
            onChange={(event) => {
              setPage(1);
              setFilter(event.target.value);
            }}
            aria-label="Filter users by plan"
          >
            <option value="">All plans</option>
            <option>Free</option>
            <option>Plus</option>
            <option>Pro</option>
          </select>
          <select
            value={accountStatus}
            onChange={(event) => {
              setPage(1);
              setAccountStatus(event.target.value);
            }}
            aria-label="Filter users by status"
          >
            <option value="">All account statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <select
            value={registrationDays}
            onChange={(event) => {
              setPage(1);
              setRegistrationDays(event.target.value);
            }}
            aria-label="Filter users by registration date"
          >
            <option value="">Any registration date</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 12 months</option>
          </select>
        </div>
        <span>{data?.total ?? "—"} accounts</span>
      </div>
      {notice && (
        <div className="admin-notice" role="status">
          {notice}
          <button
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {error && <ErrorBox message={error} retry={load} />}
      <div className="admin-table-wrap">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Account role</th>
              <th>Plan</th>
              <th>Subscription</th>
              <th>Billing</th>
              <th>Period starts</th>
              <th>Period ends</th>
              <th>Account</th>
              <th>Registered</th>
              <th>Last activity</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {data?.users.map((user) => (
              <tr key={user._id}>
                <td>
                  <strong>{user.name}</strong>
                  <small>{user.email}</small>
                </td>
                <td>{user.role}</td>
                <td>{user.plan}</td>
                <td>{user.subscriptionStatus}</td>
                <td>{user.billingInterval || "—"}</td>
                <td>
                  {user.currentPeriodStart
                    ? new Date(user.currentPeriodStart).toLocaleDateString()
                    : "—"}
                </td>
                <td>
                  {user.currentPeriodEnd
                    ? new Date(user.currentPeriodEnd).toLocaleDateString()
                    : "—"}
                </td>
                <td>
                  <span className={`status-pill ${user.accountStatus}`}>
                    {user.accountStatus}
                  </span>
                </td>
                <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                <td>
                  {user.lastActivityAt
                    ? new Date(user.lastActivityAt).toLocaleString()
                    : "Not recorded"}
                </td>
                <td>
                  <button
                    className="admin-delete-row"
                    aria-label={`Delete ${user.name} (${user.email})`}
                    onClick={() => {
                      setSelectedUser(user);
                      setDeleteError("");
                      setNotice("");
                    }}
                  >
                    <Trash2 size={15} />
                    <span>Delete</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !data.users.length && (
          <Empty>No users match these filters.</Empty>
        )}
      </div>
      <div className="admin-pagination">
        <button disabled={!data || page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span>
          Page {page} of {data?.pages || 1}
        </span>
        <button
          disabled={!data || page >= data.pages}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
      {selectedUser && (
        <div
          className="admin-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleting)
              setSelectedUser(null);
          }}
        >
          <section
            ref={deleteModalRef}
            className="admin-confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            aria-describedby="delete-user-warning"
          >
            <span className="admin-danger-icon">
              <Trash2 size={19} />
            </span>
            <h2 id="delete-user-title">Delete this user?</h2>
            <p className="admin-delete-identity">
              <strong>{selectedUser.name}</strong>
              <span>{selectedUser.email}</span>
            </p>
            <p id="delete-user-warning">
              This permanently deletes the account and its transaction history
              and activity records. This cannot be undone.
            </p>
            {deleteError && (
              <div className="admin-error" role="alert">
                {deleteError}
              </div>
            )}
            <div className="admin-modal-actions">
              <button
                autoFocus
                disabled={deleting}
                onClick={() => {
                  setSelectedUser(null);
                  setDeleteError("");
                }}
              >
                Cancel
              </button>
              <button
                className="danger"
                disabled={deleting}
                onClick={deleteSelected}
              >
                {deleting ? "Deleting…" : "Delete user"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function AdminSettings({ user, onUserUpdated }) {
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState(null);
  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileBusy(true);
    setProfileMessage(null);
    try {
      const result = await call("/profile", {
        method: "PUT",
        body: JSON.stringify({ name, email }),
      });
      setName(result.user.name);
      setEmail(result.user.email);
      onUserUpdated(result.user);
      setProfileMessage({ ok: true, text: "Profile changes saved." });
    } catch (err) {
      setProfileMessage({ ok: false, text: err.message });
    } finally {
      setProfileBusy(false);
    }
  };
  const updatePassword = async (event) => {
    event.preventDefault();
    setPasswordMessage(null);
    if (newPassword.length < 8 || !/[^A-Za-z0-9]/.test(newPassword)) {
      setPasswordMessage({
        ok: false,
        text: "Use at least 8 characters and include at least one special character.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({
        ok: false,
        text: "The new passwords do not match.",
      });
      return;
    }
    setPasswordBusy(true);
    try {
      const result = await call("/password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage({ ok: true, text: result.message });
    } catch (err) {
      setPasswordMessage({ ok: false, text: err.message });
    } finally {
      setPasswordBusy(false);
    }
  };
  return (
    <>
      <PageHeading
        kicker="ADMINISTRATION"
        title="Settings"
        description="Manage your administrator profile and account security."
      />
      <section className="admin-settings-card">
        <div className="admin-settings-title">
          <UserRound size={18} />
          <div>
            <h2>Admin profile</h2>
            <p>Update the name and email shown across the admin dashboard.</p>
          </div>
        </div>
        <form onSubmit={saveProfile} className="admin-settings-form">
          <label>
            Full name
            <input
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            Email address
            <input
              required
              type="email"
              maxLength={254}
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {profileMessage && (
            <div
              className={
                profileMessage.ok ? "admin-form-success" : "admin-form-error"
              }
              role={profileMessage.ok ? "status" : "alert"}
            >
              {profileMessage.text}
            </div>
          )}
          <button
            className="admin-primary admin-settings-submit"
            disabled={profileBusy}
          >
            {profileBusy ? "Saving…" : "Save changes"}
          </button>
        </form>
      </section>
      <section className="admin-settings-card">
        <div className="admin-settings-title">
          <Shield size={18} />
          <div>
            <h2>Security</h2>
            <p>
              Enter your current password before choosing a new one. Use at
              least 8 characters and include one special character.
            </p>
          </div>
        </div>
        <form onSubmit={updatePassword} className="admin-settings-form">
          <label>
            Current password
            <input
              required
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </label>
          <label>
            New password
            <input
              required
              type="password"
              minLength={8}
              maxLength={200}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </label>
          <label>
            Confirm new password
            <input
              required
              type="password"
              minLength={8}
              maxLength={200}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </label>
          {passwordMessage && (
            <div
              className={
                passwordMessage.ok ? "admin-form-success" : "admin-form-error"
              }
              role={passwordMessage.ok ? "status" : "alert"}
            >
              {passwordMessage.text}
            </div>
          )}
          <button
            className="admin-primary admin-settings-submit"
            disabled={passwordBusy}
          >
            {passwordBusy ? "Updating…" : "Update password"}
          </button>
        </form>
      </section>
    </>
  );
}

function UsagePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    call("/overview?days=30")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);
  return (
    <>
      <PageHeading
        kicker="PRODUCT ANALYTICS"
        title="Feature usage"
        description="Feature events are captured only after successful server operations."
      />
      {error && <ErrorBox message={error} />}
      {!data ? (
        <div className="admin-loading">Loading usage…</div>
      ) : (
        <section className="admin-card">
          <div className="admin-card-heading">
            <div>
              <h2>Activity by feature · 30 days</h2>
              <p>Unique users, confirmed operations, and failures</p>
            </div>
          </div>
          <div className="usage-table">
            {data.charts.features.length ? (
              data.charts.features.map((item) => (
                <div key={item.feature}>
                  <strong>{item.feature}</strong>
                  <span>{item.uniqueUsers} users</span>
                  <span>{item.events} events</span>
                  <span>{item.failures} failures</span>
                </div>
              ))
            ) : (
              <Empty>No feature activity is recorded yet.</Empty>
            )}
          </div>
        </section>
      )}
    </>
  );
}
function formatNaira(kobo) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format((Number(kobo) || 0) / 100);
}

function SubscriptionsPage() {
  const [days, setDays] = useState(30);
  const [plan, setPlan] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      setData(
        await call(
          `/subscriptions?days=${days}&page=${page}&limit=20${plan ? `&plan=${plan}` : ""}${status ? `&status=${status}` : ""}`,
        ),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [days, page, plan, status]);
  // load owns the request and loading state for this route.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    load();
  }, [load]);
  const totalPaid = (data?.plans?.Plus || 0) + (data?.plans?.Pro || 0);
  const freeShare = data?.plans
    ? (data.plans.Free /
        Math.max(
          1,
          Object.values(data.plans).reduce((sum, count) => sum + count, 0),
        )) *
      100
    : 0;
  return (
    <>
      <PageHeading
        kicker="BILLING"
        title="Subscriptions & Plans"
        description="Current entitlement counts come from active, unexpired subscription records."
        controls={
          <label className="admin-select-control">
            Created in
            <select
              value={days}
              onChange={(event) => {
                setPage(1);
                setDays(Number(event.target.value));
              }}
            >
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 12 months</option>
              <option value={3650}>Last 10 years</option>
            </select>
          </label>
        }
      />
      {error && <ErrorBox message={error} retry={load} />}
      {busy && !data ? (
        <div className="admin-loading-inline">Loading subscriptions…</div>
      ) : (
        data && (
          <>
            <div className="admin-metrics admin-metrics-3">
              <Metric
                title="Free accounts"
                value={data.plans.Free}
                icon={Users}
              />
              <Metric
                title="Plus subscribers"
                value={data.plans.Plus}
                icon={WalletCards}
              />
              <Metric
                title="Pro subscribers"
                value={data.plans.Pro}
                icon={CreditCard}
              />
            </div>
            <div className="admin-grid">
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Current plan distribution</h2>
                    <p>Accounts by active, unexpired entitlement</p>
                  </div>
                </div>
                <div className="admin-distribution">
                  <div
                    className="admin-donut"
                    style={{
                      "--free-share": `${freeShare}%`,
                      "--plus-share": `${
                        (data.plans.Plus /
                          Math.max(
                            1,
                            Object.values(data.plans).reduce(
                              (sum, count) => sum + count,
                              0,
                            ),
                          )) *
                        100
                      }%`,
                    }}
                    role="img"
                    aria-label={`Plan distribution: ${data.plans.Free} Free, ${data.plans.Plus} Plus, ${data.plans.Pro} Pro`}
                  >
                    <div>
                      <strong>
                        {Object.values(data.plans)
                          .reduce((sum, count) => sum + count, 0)
                          .toLocaleString()}
                      </strong>
                      <small>accounts</small>
                    </div>
                  </div>
                  <div className="admin-legend">
                    <p>
                      <i className="free" />
                      Free <strong>{data.plans.Free.toLocaleString()}</strong>
                    </p>
                    <p>
                      <i className="plus" />
                      Plus <strong>{data.plans.Plus.toLocaleString()}</strong>
                    </p>
                    <p>
                      <i className="pro" />
                      Pro <strong>{data.plans.Pro.toLocaleString()}</strong>
                    </p>
                  </div>
                </div>
              </section>
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Subscription status</h2>
                    <p>
                      Stored provider state; expired periods are derived from
                      their end date
                    </p>
                  </div>
                </div>
                <div className="admin-status-grid">
                  {Object.entries(data.statuses).map(([key, count]) => (
                    <div key={key}>
                      <span>{key.replace("_", " ")}</span>
                      <strong>{count.toLocaleString()}</strong>
                    </div>
                  ))}
                </div>
                <p className="admin-billing-note">
                  {totalPaid.toLocaleString()} paid-plan accounts currently have
                  an active entitlement. Historical upgrades and churn are
                  unavailable because plan-change history is not stored.
                </p>
              </section>
            </div>
            <section className="admin-card">
              <div className="admin-card-heading">
                <div>
                  <h2>Subscription records</h2>
                  <p>
                    {data.total.toLocaleString()} records · created within
                    selected range
                  </p>
                </div>
                <div className="admin-table-filters">
                  <select
                    value={plan}
                    onChange={(event) => {
                      setPage(1);
                      setPlan(event.target.value);
                    }}
                    aria-label="Filter subscription plan"
                  >
                    <option value="">All plans</option>
                    <option>Plus</option>
                    <option>Pro</option>
                  </select>
                  <select
                    value={status}
                    onChange={(event) => {
                      setPage(1);
                      setStatus(event.target.value);
                    }}
                    aria-label="Filter subscription status"
                  >
                    <option value="">All statuses</option>
                    {Object.keys(data.statuses).map((value) => (
                      <option key={value} value={value}>
                        {value.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="admin-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Plan</th>
                      <th>Billing</th>
                      <th>Status</th>
                      <th>Period ends</th>
                      <th>Record created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.subscriptions.length ? (
                      data.subscriptions.map((item) => (
                        <tr key={`${item.accountEmail}-${item.createdAt}`}>
                          <td>
                            <strong>
                              {item.accountName || "Unknown account"}
                            </strong>
                            <small>{item.accountEmail}</small>
                          </td>
                          <td>{item.plan}</td>
                          <td>{item.billingInterval}</td>
                          <td>
                            <span
                              className={`status-pill ${item.status === "expired" || item.status === "cancelled" ? "suspended" : ""}`}
                            >
                              {item.status.replace("_", " ")}
                            </span>
                          </td>
                          <td>
                            {new Date(
                              item.currentPeriodEnd,
                            ).toLocaleDateString()}
                          </td>
                          <td>
                            {new Date(item.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6">
                          <Empty>
                            No subscription records match these filters.
                          </Empty>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={data.page}
                pages={data.pages}
                setPage={setPage}
              />
            </section>
          </>
        )
      )}
    </>
  );
}

function PaymentsPage() {
  const [days, setDays] = useState(30);
  const [plan, setPlan] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      setData(
        await call(
          `/payments?days=${days}&page=${page}&limit=20${plan ? `&plan=${plan}` : ""}${status ? `&status=${status}` : ""}`,
        ),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [days, page, plan, status]);
  // load owns the request and loading state for this route.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    load();
  }, [load]);
  return (
    <>
      <PageHeading
        kicker="BILLING"
        title="Transactions & Payments"
        description="Payment attempts and Bachs-confirmed outcomes. Amounts are stored and shown in Nigerian naira."
        controls={
          <label className="admin-select-control">
            Created in
            <select
              value={days}
              onChange={(event) => {
                setPage(1);
                setDays(Number(event.target.value));
              }}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 12 months</option>
              <option value={3650}>Last 10 years</option>
            </select>
          </label>
        }
      />
      {error && <ErrorBox message={error} retry={load} />}
      {busy && !data ? (
        <div className="admin-loading-inline">Loading payment records…</div>
      ) : (
        data && (
          <section className="admin-card">
            <div className="admin-card-heading">
              <div>
                <h2>Payment records</h2>
                <p>
                  {data.total.toLocaleString()} attempts · records are
                  deduplicated by provider reference
                </p>
              </div>
              <div className="admin-table-filters">
                <select
                  value={plan}
                  onChange={(event) => {
                    setPage(1);
                    setPlan(event.target.value);
                  }}
                  aria-label="Filter payment plan"
                >
                  <option value="">All plans</option>
                  <option>Plus</option>
                  <option>Pro</option>
                </select>
                <select
                  value={status}
                  onChange={(event) => {
                    setPage(1);
                    setStatus(event.target.value);
                  }}
                  aria-label="Filter payment status"
                >
                  <option value="">All statuses</option>
                  {[
                    "initializing",
                    "pending",
                    "success",
                    "failed",
                    "review",
                  ].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Customer</th>
                    <th>Plan</th>
                    <th>Amount</th>
                    <th>Provider</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.length ? (
                    data.payments.map((payment) => (
                      <tr key={payment.reference}>
                        <td>
                          <strong>{payment.reference}</strong>
                        </td>
                        <td>
                          {payment.customer?.name || "Unknown"}
                          <small>
                            {payment.customer?.email || "Account unavailable"}
                          </small>
                        </td>
                        <td>
                          {payment.plan}
                          <small>{payment.billingInterval}</small>
                        </td>
                        <td>{formatNaira(payment.amountKobo)}</td>
                        <td>{payment.provider}</td>
                        <td>
                          <span
                            className={`status-pill ${payment.status === "failed" || payment.status === "review" ? "suspended" : ""}`}
                          >
                            {payment.status}
                            {payment.verified ? " · verified" : ""}
                          </span>
                        </td>
                        <td>{new Date(payment.createdAt).toLocaleString()}</td>
                        <td>
                          {payment.paidAt
                            ? new Date(payment.paidAt).toLocaleString()
                            : "—"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="8">
                        <Empty>No payment records match these filters.</Empty>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="admin-data-note">
              Refunds and settlement status are not stored by the current
              payment integration. A successful payment is not presented as
              settled funds.
            </p>
            <Pagination page={data.page} pages={data.pages} setPage={setPage} />
          </section>
        )
      )}
    </>
  );
}

function Pagination({ page, pages, setPage }) {
  return (
    <div className="admin-pagination">
      <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
        Previous
      </button>
      <span>
        Page {page} of {pages || 1}
      </span>
      <button disabled={page >= pages} onClick={() => setPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

function SiteAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      setData(await call(`/analytics?days=${days}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [days]);
  // load owns the request and loading state for this route.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    load();
  }, [load]);
  const max = Math.max(
    1,
    ...(data?.trend || []).flatMap((row) => [row.pageViews, row.visitors]),
  );
  const signupRate = data?.funnel.signupStartedSessions
    ? (data.funnel.signupCompletedSessions /
        data.funnel.signupStartedSessions) *
      100
    : null;
  const paymentRate = data?.funnel.checkoutStartedSessions
    ? (data.funnel.paymentCompletedSessions /
        data.funnel.checkoutStartedSessions) *
      100
    : null;
  return (
    <>
      <PageHeading
        kicker="TRAFFIC"
        title="Site Analytics"
        description="Anonymous page and conversion events collected only after visitor consent."
        controls={
          <label className="admin-select-control">
            Period
            <select
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 12 months</option>
              <option value={3650}>Last 10 years</option>
            </select>
          </label>
        }
      />
      {error && <ErrorBox message={error} retry={load} />}
      {busy && !data ? (
        <div className="admin-loading-inline">Loading visitor analytics…</div>
      ) : (
        data && (
          <>
            <div className="admin-analytics-tracking">
              <Globe2 size={16} />
              <span>
                {data.trackingStartedAt
                  ? `Tracking began ${new Date(data.trackingStartedAt).toLocaleString()}. Historical visitor data before this date is unavailable.`
                  : "Tracking is ready. No opted-in visitor events have been collected yet."}
              </span>
            </div>
            <div className="admin-metrics">
              <Metric
                title="Unique visitors"
                value={data.metrics.uniqueVisitors}
                icon={Users}
              />
              <Metric
                title="Visits"
                value={data.metrics.visits}
                icon={Activity}
              />
              <Metric
                title="Active visitors · 30 min"
                value={data.metrics.activeVisitors30m}
                icon={Globe2}
              />
              <Metric
                title="Page views"
                value={data.metrics.pageViews}
                icon={Eye}
              />
            </div>
            <div className="admin-grid">
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Visitors and page views</h2>
                    <p>Trend grouping adjusts with the selected period</p>
                  </div>
                  <div className="admin-chart-legend">
                    <span>
                      <i className="visitors" />
                      Visitors
                    </span>
                    <span>
                      <i className="pageviews" />
                      Page views
                    </span>
                  </div>
                </div>
                {data.trend.length ? (
                  <div className="admin-analytics-bars">
                    {data.trend.map((row) => (
                      <div
                        key={row.date}
                        title={`${new Date(row.date).toLocaleDateString()}: ${row.visitors} visitors, ${row.pageViews} views`}
                      >
                        <div className="admin-bar-pair">
                          <i
                            className="visitors"
                            style={{
                              height: `${Math.max(3, (row.visitors / max) * 100)}%`,
                            }}
                          />
                          <i
                            className="pageviews"
                            style={{
                              height: `${Math.max(3, (row.pageViews / max) * 100)}%`,
                            }}
                          />
                        </div>
                        <small>
                          {new Date(row.date).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty>No visitor events in this period.</Empty>
                )}
              </section>
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Conversion activity</h2>
                    <p>Events from consented sessions</p>
                  </div>
                </div>
                <div className="admin-funnel-list">
                  <div>
                    <span>Pricing page visits</span>
                    <strong>{data.events.pricingViews}</strong>
                  </div>
                  <div>
                    <span>Upgrade clicks</span>
                    <strong>{data.events.upgradeClicks}</strong>
                  </div>
                  <div>
                    <span>Signup starts</span>
                    <strong>{data.events.signupStarts}</strong>
                  </div>
                  <div>
                    <span>Completed signups</span>
                    <strong>{data.events.completedSignups}</strong>
                    <small>
                      {signupRate === null
                        ? "Rate unavailable"
                        : `${signupRate.toFixed(1)}% of signup-start sessions`}
                    </small>
                  </div>
                  <div>
                    <span>Checkout starts</span>
                    <strong>{data.events.checkoutStarts}</strong>
                  </div>
                  <div>
                    <span>Verified completed payments</span>
                    <strong>{data.events.completedPayments}</strong>
                    <small>
                      {paymentRate === null
                        ? "Rate unavailable"
                        : `${paymentRate.toFixed(1)}% of checkout-start sessions`}
                    </small>
                  </div>
                </div>
              </section>
            </div>
            <div className="admin-grid">
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Top pages</h2>
                    <p>Page views and unique visitors</p>
                  </div>
                </div>
                <div className="admin-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Page</th>
                        <th>Views</th>
                        <th>Visitors</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topPages.length ? (
                        data.topPages.map((row) => (
                          <tr key={row.path}>
                            <td>{row.path}</td>
                            <td>{row.pageViews.toLocaleString()}</td>
                            <td>{row.uniqueVisitors.toLocaleString()}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="3">
                            <Empty>No page-view data yet.</Empty>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Traffic sources & devices</h2>
                    <p>Referring host only; no full URLs are retained</p>
                  </div>
                </div>
                <div className="admin-breakdown-columns">
                  <Breakdown
                    title="Sources"
                    rows={data.sources}
                    label="source"
                  />
                  <Breakdown
                    title="Devices"
                    rows={data.devices}
                    label="device"
                  />
                  <Breakdown
                    title="Browsers"
                    rows={data.browsers}
                    label="browser"
                  />
                </div>
              </section>
            </div>
            <div className="admin-grid">
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Landing pages</h2>
                    <p>First page view in each recorded session</p>
                  </div>
                </div>
                <AnalyticsPathList rows={data.landingPages} />
              </section>
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Exit pages</h2>
                    <p>Last page view in each recorded session</p>
                  </div>
                </div>
                <AnalyticsPathList rows={data.exitPages} />
              </section>
            </div>
          </>
        )
      )}
    </>
  );
}

function Breakdown({ title, rows, label }) {
  return (
    <div className="admin-breakdown">
      <h3>{title}</h3>
      {rows.length ? (
        rows.map((row) => (
          <div key={row[label]}>
            <span>{row[label] || "Unknown"}</span>
            <strong>{row.count.toLocaleString()}</strong>
          </div>
        ))
      ) : (
        <Empty>No data</Empty>
      )}
    </div>
  );
}
function AnalyticsPathList({ rows }) {
  return rows.length ? (
    <div className="admin-path-list">
      {rows.map((row) => (
        <div key={row.path}>
          <span>{row.path}</span>
          <strong>{row.sessions.toLocaleString()} sessions</strong>
        </div>
      ))}
    </div>
  ) : (
    <Empty>No session paths recorded yet.</Empty>
  );
}

function RevenuePage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      setData(await call(`/revenue?days=${days}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [days]);
  // load owns the request and loading state for this route.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    load();
  }, [load]);
  const max = Math.max(1, ...(data?.trend || []).map((row) => row.amountKobo));
  const paid =
    (data?.byPlan?.Plus?.amountKobo || 0) +
    (data?.byPlan?.Pro?.amountKobo || 0);
  return (
    <>
      <PageHeading
        kicker="FINANCE"
        title="Finance & Revenue"
        description="Gross verified Bachs payments; payment attempts, refunds, and settlement are reported separately."
        controls={
          <label className="admin-select-control">
            Period
            <select
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 12 months</option>
              <option value={3650}>Last 10 years</option>
            </select>
          </label>
        }
      />
      {error && <ErrorBox message={error} retry={load} />}
      {busy && !data ? (
        <div className="admin-loading-inline">Loading verified payments…</div>
      ) : (
        data && (
          <>
            <div className="admin-metrics admin-metrics-3">
              <Metric
                title="Verified gross revenue"
                value={formatNaira(data.grossKobo)}
                icon={CreditCard}
                caption="Bachs-verified NGN payments"
              />
              <Metric
                title="Successful payments"
                value={data.successfulPayments}
                icon={ReceiptText}
                caption="Verified in selected period"
              />
              <Metric
                title="Average payment"
                value={formatNaira(data.averagePaymentKobo)}
                icon={Activity}
                caption="Gross per successful payment"
              />
            </div>
            <div className="admin-grid">
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Gross revenue trend</h2>
                    <p>Successful verified payments · daily · NGN</p>
                  </div>
                </div>
                {data.trend.length ? (
                  <div className="admin-money-bars">
                    {data.trend.map((row) => (
                      <div
                        key={row.date}
                        title={`${new Date(row.date).toLocaleDateString()}: ${formatNaira(row.amountKobo)}`}
                      >
                        <i
                          style={{
                            height: `${Math.max(4, (row.amountKobo / max) * 100)}%`,
                          }}
                        />
                        <small>
                          {new Date(row.date).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty>No verified payments in this period.</Empty>
                )}
              </section>
              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Revenue by plan</h2>
                    <p>Verified successful payments only</p>
                  </div>
                </div>
                <div className="admin-plan-revenue">
                  <article>
                    <span>Plus</span>
                    <strong>{formatNaira(data.byPlan.Plus.amountKobo)}</strong>
                    <small>
                      {data.byPlan.Plus.payments} payments ·{" "}
                      {data.byPlan.Plus.customers} customers
                    </small>
                  </article>
                  <article>
                    <span>Pro</span>
                    <strong>{formatNaira(data.byPlan.Pro.amountKobo)}</strong>
                    <small>
                      {data.byPlan.Pro.payments} payments ·{" "}
                      {data.byPlan.Pro.customers} customers
                    </small>
                  </article>
                </div>
                <p className="admin-billing-note">
                  The previous comparable period recorded{" "}
                  {formatNaira(data.previousGrossKobo)}. Revenue growth is not
                  shown as a percentage when the comparison base is zero.
                </p>
              </section>
            </div>
            <section className="admin-card">
              <div className="admin-card-heading">
                <div>
                  <h2>Payment attempts</h2>
                  <p>
                    {data.attempts.total.toLocaleString()} attempts created
                    during selected period
                  </p>
                </div>
              </div>
              <div className="admin-status-grid">
                {Object.entries(data.attempts.statuses).map(([key, count]) => (
                  <div key={key}>
                    <span>{key}</span>
                    <strong>{count.toLocaleString()}</strong>
                  </div>
                ))}
              </div>
              <div className="admin-finance-disclosure">
                <span>Gross verified payments</span>
                <strong>{formatNaira(paid)}</strong>
                <span>Refunds</span>
                <strong>Not tracked</strong>
                <span>Net revenue</span>
                <strong>Unavailable while refunds are untracked</strong>
                <span>Settled funds</span>
                <strong>Not tracked</strong>
              </div>
            </section>
            <p className="admin-data-note">
              Revenue includes only NGN records marked successful after backend
              Bachs verification and fulfillment. Stored amounts are in kobo and
              are converted to naira for display. No refund or settlement fields
              exist in the current payment data.
            </p>
          </>
        )
      )}
    </>
  );
}
function HealthPage({ compact = false }) {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    call("/health")
      .then(setHealth)
      .catch((err) => setError(err.message));
  }, []);
  return (
    <>
      {!compact && (
        <PageHeading
          kicker="OPERATIONS"
          title="System health"
          description="Service availability and configuration status."
        />
      )}
      {error && <ErrorBox message={error} />}
      {!health ? (
        <div className="admin-loading-inline">Checking services…</div>
      ) : (
        <section className="admin-health-list">
          {Object.entries(health).map(([name, value]) => (
            <div key={name}>
              <span>{name.replaceAll(/([A-Z])/g, " $1")}</span>
              <small
                className={
                  ["connected", "configuration_present"].includes(value)
                    ? "health-good"
                    : ""
                }
              >
                {value.replaceAll("_", " ")}
              </small>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
function AuditPage({ compact = false }) {
  const [days, setDays] = useState(30);
  const [severity, setSeverity] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setError("");
      setData(
        await call(
          `/audit?page=${page}&limit=25&days=${days}${severity ? `&severity=${severity}` : ""}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
        ),
      );
    } catch (err) {
      setError(err.message);
    }
  }, [page, days, severity, search]);
  // load owns the request for the selected audit filters.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    load();
  }, [load]);
  return (
    <>
      {!compact && (
        <PageHeading
          kicker="SECURITY"
          title="Audit log"
          description="Recorded administrator security and account-change events."
        />
      )}
      {error && <ErrorBox message={error} retry={load} />}
      <section className="admin-audit-content">
        <div className="admin-toolbar">
          <div className="admin-table-filters">
            <label className="admin-search">
              <Search size={15} />
              <input
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value.slice(0, 80));
                }}
                placeholder="Search audit actions"
              />
            </label>
            <select
              value={severity}
              onChange={(event) => {
                setPage(1);
                setSeverity(event.target.value);
              }}
              aria-label="Filter by severity"
            >
              <option value="">All severities</option>
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
            </select>
            <select
              value={days}
              onChange={(event) => {
                setPage(1);
                setDays(Number(event.target.value));
              }}
              aria-label="Filter audit date"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 12 months</option>
              <option value={3650}>Last 10 years</option>
            </select>
          </div>
          <span>{data?.total ?? "—"} events</span>
        </div>
        {!data ? (
          <div className="admin-loading-inline">Loading audit records…</div>
        ) : (
          <>
            <div className="admin-event-list">
              {data.logs.length ? (
                data.logs.map((log) => (
                  <div key={log._id}>
                    <span className={`event-dot ${log.outcome}`} />
                    <strong>{log.action}</strong>
                    <small>
                      {log.actor?.email || "Unknown account"} · {log.severity} ·{" "}
                      {new Date(log.createdAt).toLocaleString()}
                    </small>
                  </div>
                ))
              ) : (
                <Empty>No audit events match these filters.</Empty>
              )}
            </div>
            <Pagination page={data.page} pages={data.pages} setPage={setPage} />
          </>
        )}
      </section>
    </>
  );
}
function IntegrationPage({ kind }) {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const field = kind === "ai" ? "ai" : "bankSync";
  const title = kind === "ai" ? "AI Usage" : "Bank Connections";
  const detail =
    kind === "ai"
      ? "No AI provider integration or query-usage records are configured."
      : "No bank connection provider, account model, or synchronization records are configured.";
  useEffect(() => {
    call("/health")
      .then(setHealth)
      .catch((err) => setError(err.message));
  }, []);
  const configured =
    health?.[field] === "connected" || health?.[field] === "configured";
  return (
    <>
      <PageHeading
        kicker={kind === "ai" ? "PRODUCT" : "INTEGRATIONS"}
        title={title}
        description={
          kind === "ai"
            ? "Usage and request health from configured AI features."
            : "Connected accounts and synchronization health."
        }
      />
      {error && <ErrorBox message={error} />}
      {!health ? (
        <div className="admin-loading-inline">Checking integration status…</div>
      ) : (
        <section className="admin-card admin-placeholder">
          <span
            className={`admin-placeholder-icon ${configured ? "configured" : ""}`}
          >
            {kind === "ai" ? <Bot size={21} /> : <Building2 size={21} />}
          </span>
          <div>
            <h2>{configured ? "Integration configured" : "Not configured"}</h2>
            <p>
              {configured
                ? "A connection is configured, but usage records are not currently available."
                : detail}
            </p>
            <small className="admin-data-note">
              Status reported by backend: {health[field].replaceAll("_", " ")}
            </small>
          </div>
        </section>
      )}
    </>
  );
}

export default function Admin() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const location = useLocation();
  useEffect(() => {
    let live = true;
    const expire = () => {
      if (live) setUser(null);
    };
    window.addEventListener("fintrack-admin-session-expired", expire);
    call("/session")
      .then((data) => {
        if (live) setUser(data.user);
      })
      .catch(() => {
        if (live) setUser(null);
      })
      .finally(() => {
        if (live) setChecking(false);
      });
    return () => {
      live = false;
      window.removeEventListener("fintrack-admin-session-expired", expire);
    };
  }, []);
  if (checking)
    return <div className="admin-loading">Checking administrator session…</div>;
  if (!user)
    return location.pathname.endsWith("/login") ? (
      <AdminLogin onLogin={setUser} />
    ) : (
      <Navigate to="/admin/login" replace state={{ from: location }} />
    );
  if (location.pathname.endsWith("/login"))
    return <Navigate to="/admin" replace />;
  return (
    <AdminShell
      user={user}
      onLogout={() => setUser(null)}
      onUserUpdated={(updated) =>
        setUser((current) => ({ ...current, ...updated }))
      }
    />
  );
}
