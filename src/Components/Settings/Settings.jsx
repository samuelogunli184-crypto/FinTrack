import { useCallback, useEffect, useState } from "react";
import {
  User,
  Bell,
  Shield,
  Lock,
  Smartphone,
  Trash2,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import "./Settings.css";
import { clearUserAuthState } from "../../utils/authStorage";
import { apiUrl } from "../../utils/api";

const API_BASE = apiUrl("auth");

const DEFAULT_PREFERENCES = {
  transactionNotifications: true,
  weeklySummary: true,
};

function Settings() {
  const [activeTab, setActiveTab] = useState("profile");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    phone: "",
  });
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [notice, setNotice] = useState({ type: "", message: "" });

  const token = localStorage.getItem("token");

  const request = useCallback(
    async (path, options = {}) => {
      const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...options.headers,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
      }

      return data;
    },
    [token]
  );

  const showNotice = (type, message) => {
    setNotice({ type, message });
  };

  useEffect(() => {
    let cancelled = false;

    async function loadSettings() {
      try {
        const data = await request("/me");

        if (cancelled) return;

        const currentUser = data.user;

        setUser(currentUser);
        setProfile({
          name: currentUser.name || "",
          email: currentUser.email || "",
          phone: currentUser.phone || "",
        });

        setPreferences({
          ...DEFAULT_PREFERENCES,
          ...(currentUser.preferences || {}),
        });
      } catch (error) {
        if (!cancelled) {
          showNotice("error", error.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSettings();

    return () => {
      cancelled = true;
    };
  }, [request]);

  const navigateTo = (section) => {
    setActiveTab(section);

    document.getElementById(`settings-${section}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleProfileChange = (event) => {
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setNotice({ type: "", message: "" });

    try {
      const data = await request("/profile", {
        method: "PUT",
        body: JSON.stringify(profile),
      });

      setUser(data.user);
      setProfile({
        name: data.user.name || "",
        email: data.user.email || "",
        phone: data.user.phone || "",
      });

      showNotice("success", data.message || "Profile updated.");
    } catch (error) {
      showNotice("error", error.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const updatePreference = async (key) => {
    const nextPreferences = {
      ...preferences,
      [key]: !preferences[key],
    };

    setPreferences(nextPreferences);
    setSavingPreferences(true);
    setNotice({ type: "", message: "" });

    try {
      const data = await request("/preferences", {
        method: "PUT",
        body: JSON.stringify(nextPreferences),
      });

      setPreferences(data.preferences || nextPreferences);
      showNotice("success", "Preference saved.");
    } catch (error) {
      setPreferences(preferences);
      showNotice("error", error.message);
    } finally {
      setSavingPreferences(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();

    if (newPassword.length < 8 || !/[^A-Za-z0-9]/.test(newPassword)) {
      showNotice("error", "Use at least 8 characters and include at least one special character.");
      return;
    }

    if (newPassword !== confirmPassword) {
      showNotice("error", "Your new passwords do not match.");
      return;
    }

    setChangingPassword(true);
    setNotice({ type: "", message: "" });

    try {
      const data = await request("/change-password", {
        method: "PUT",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      showNotice("success", data.message || "Password changed.");
    } catch (error) {
      showNotice("error", error.message);
    } finally {
      setChangingPassword(false);
    }
  };

  const deleteAccount = async (event) => {
    event.preventDefault();

    if (!deletePassword) {
      showNotice("error", "Enter your password to confirm deletion.");
      return;
    }

    setDeletingAccount(true);

    try {
      await request("/account", {
        method: "DELETE",
        body: JSON.stringify({ password: deletePassword }),
      });

      clearUserAuthState();

      window.location.assign("/");
    } catch (error) {
      showNotice("error", error.message);
      setDeletingAccount(false);
    }
  };

  const closeDeleteModal = () => {
    if (deletingAccount) return;

    setDeleteOpen(false);
    setDeletePassword("");
  };

  if (loading) {
    return (
      <div className="settings-loading">
        <LoaderCircle className="settings-spinner" size={24} />
        <span>Loading settings...</span>
      </div>
    );
  }

  return (
    <div className="settings-page">
      <div className="settings-layout">
        <nav className="settings-menu" aria-label="Settings navigation">
          <button
            className={`settings-menu-item ${
              activeTab === "profile" ? "active" : ""
            }`}
            onClick={() => navigateTo("profile")}
          >
            <User size={17} />
            <span>Profile</span>
          </button>

          <button
            className={`settings-menu-item ${
              activeTab === "notifications" ? "active" : ""
            }`}
            onClick={() => navigateTo("notifications")}
          >
            <Bell size={17} />
            <span>Notifications</span>
          </button>

          <button
            className={`settings-menu-item ${
              activeTab === "security" ? "active" : ""
            }`}
            onClick={() => navigateTo("security")}
          >
            <Shield size={17} />
            <span>Security</span>
          </button>
        </nav>

        <main className="settings-content">
          {notice.message && (
            <div
              className={`settings-notice ${notice.type}`}
              role="status"
              aria-live="polite"
            >
              {notice.type === "success" ? (
                <CheckCircle2 size={17} />
              ) : (
                <AlertCircle size={17} />
              )}
              <span>{notice.message}</span>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setNotice({ type: "", message: "" })}
              >
                <X size={15} />
              </button>
            </div>
          )}

          <section
            className="settings-section"
            id="settings-profile"
          >
            <div className="settings-section-header">
              <h2>Profile</h2>
              <p>Your personal information.</p>
            </div>

            <div className="profile-area">
              <div className="large-avatar">
                {(profile.name || user?.email || "?")
                  .trim()
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div className="profile-identity">
                <h3>{profile.name || "Your account"}</h3>
                <p>{profile.email}</p>
                {user?.createdAt && (
                  <span className="account-created">
                    Joined{" "}
                    {new Date(user.createdAt).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                )}
              </div>
            </div>

            <form onSubmit={saveProfile}>
              <div className="settings-form-grid">
                <div className="settings-field">
                  <label htmlFor="settings-name">Full name</label>
                  <input
                    id="settings-name"
                    name="name"
                    type="text"
                    value={profile.name}
                    onChange={handleProfileChange}
                    autoComplete="name"
                    required
                    maxLength={100}
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="settings-email">Email address</label>
                  <input
                    id="settings-email"
                    name="email"
                    type="email"
                    value={profile.email}
                    onChange={handleProfileChange}
                    autoComplete="email"
                    required
                    maxLength={254}
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="settings-phone">Phone number</label>
                  <input
                    id="settings-phone"
                    name="phone"
                    type="tel"
                    value={profile.phone}
                    onChange={handleProfileChange}
                    autoComplete="tel"
                    placeholder="Add your phone number"
                    maxLength={30}
                  />
                </div>
              </div>

              <button
                className="save-settings"
                type="submit"
                disabled={savingProfile}
              >
                {savingProfile ? "Saving..." : "Save changes"}
              </button>
            </form>
          </section>

          <section
            className="settings-section"
            id="settings-notifications"
          >
            <div className="settings-section-header">
              <h2>Preferences</h2>
              <p>Choose the updates you want enabled.</p>
            </div>

            <div className="settings-option">
              <div className="settings-option-icon">
                <Bell size={17} />
              </div>

              <div className="settings-option-text">
                <strong>Transaction notifications</strong>
                <span>
                  Enable your preference for transaction alerts.
                </span>
              </div>

              <button
                type="button"
                className={`toggle ${
                  preferences.transactionNotifications ? "active" : ""
                }`}
                role="switch"
                aria-checked={preferences.transactionNotifications}
                aria-label="Transaction notifications"
                disabled={savingPreferences}
                onClick={() =>
                  updatePreference("transactionNotifications")
                }
              >
                <span />
              </button>
            </div>

            <div className="settings-option">
              <div className="settings-option-icon">
                <Smartphone size={17} />
              </div>

              <div className="settings-option-text">
                <strong>Weekly financial summary</strong>
                <span>
                  Enable your preference for weekly financial summaries.
                </span>
              </div>

              <button
                type="button"
                className={`toggle ${
                  preferences.weeklySummary ? "active" : ""
                }`}
                role="switch"
                aria-checked={preferences.weeklySummary}
                aria-label="Weekly financial summary"
                disabled={savingPreferences}
                onClick={() => updatePreference("weeklySummary")}
              >
                <span />
              </button>
            </div>

            <p className="settings-footnote">
              These preferences are saved to your account. Actual alerts and
              scheduled summaries require a notification delivery system.
            </p>
          </section>

          <section
            className="settings-section"
            id="settings-security"
          >
            <div className="settings-section-header">
              <h2>Security</h2>
              <p>Keep your account secure.</p>
            </div>

            <form className="password-form" onSubmit={changePassword}>
              <div className="settings-password-heading">
                <div className="settings-option-icon">
                  <Lock size={17} />
                </div>
                <div className="settings-option-text">
                  <strong>Change password</strong>
                  <span>Use at least 8 characters and include one special character.</span>
                </div>
              </div>

              <div className="settings-form-grid password-grid">
                <div className="settings-field">
                  <label htmlFor="current-password">
                    Current password
                  </label>
                  <input
                    id="current-password"
                    type="password"
                    value={currentPassword}
                    onChange={(event) =>
                      setCurrentPassword(event.target.value)
                    }
                    autoComplete="current-password"
                    required
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="new-password">New password</label>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(event) =>
                      setNewPassword(event.target.value)
                    }
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>

                <div className="settings-field">
                  <label htmlFor="confirm-password">
                    Confirm new password
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="save-settings"
                disabled={changingPassword}
              >
                {changingPassword ? "Updating..." : "Update password"}
              </button>
            </form>
          </section>

          <section className="settings-section danger-zone">
            <div className="settings-section-header">
              <h2>Danger zone</h2>
              <p>Account deletion is permanent.</p>
            </div>

            <button
              type="button"
              className="delete-account"
              onClick={() => {
                setNotice({ type: "", message: "" });
                setDeleteOpen(true);
              }}
            >
              <Trash2 size={18} />
              <div>
                <strong>Delete account</strong>
                <span>
                  Permanently delete your account and its transactions.
                </span>
              </div>
            </button>
          </section>
        </main>
      </div>

      {deleteOpen && (
        <div
          className="delete-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDeleteModal();
          }}
        >
          <div
            className="delete-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
          >
            <div className="delete-modal-icon">
              <Trash2 size={22} />
            </div>

            <h2 id="delete-modal-title">Delete your account?</h2>

            <p>
              This permanently deletes your FinTrack account and its
              transactions. This action cannot be undone.
            </p>

            <form onSubmit={deleteAccount}>
              <div className="settings-field">
                <label htmlFor="delete-confirm-password">
                  Enter your password to confirm
                </label>
                <input
                  id="delete-confirm-password"
                  type="password"
                  value={deletePassword}
                  onChange={(event) => setDeletePassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>

              <div className="delete-modal-actions">
                <button
                  type="button"
                  className="cancel-delete"
                  onClick={closeDeleteModal}
                  disabled={deletingAccount}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="confirm-delete"
                  disabled={deletingAccount}
                >
                  {deletingAccount ? (
                    <>
                      <LoaderCircle size={15} className="settings-spinner" />
                      Deleting...
                    </>
                  ) : (
                    "Yes, delete account"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Settings;
