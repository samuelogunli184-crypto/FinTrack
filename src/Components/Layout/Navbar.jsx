import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  BellOff,
  Search,
  User,
  Settings,
  LogOut,
  X,
  ChevronDown,
  Crown,
  Menu,
} from "lucide-react";
import "./Navbar.css";
import ThemeToggle from "../Theme/ThemeToggle";

function Navbar({ onLogoutRequest, currentUser, menuButtonRef, mobileNavOpen, onMenuOpen }) {
  const [showProfile, setShowProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef(null);
  const notificationButtonRef = useRef(null);
  const navbarUserRef = useRef(null);

  useEffect(() => {
    if (!showProfile) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowProfile(false);
        navbarUserRef.current?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showProfile]);

  useEffect(() => {
    if (!showNotifications) return undefined;

    const closeNotifications = (event) => {
      if (!notificationRef.current?.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowNotifications(false);
        notificationButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeNotifications);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", closeNotifications);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showNotifications]);

  const handleLogoutClick = (event) => {
    setShowProfile(false);
    onLogoutRequest(event, navbarUserRef.current);
  };

  return (
    <>
      <header className="navbar">
        <div className="navbar-left">
          <button ref={menuButtonRef} className="mobile-menu-button" type="button" aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileNavOpen} aria-controls="mobile-navigation-drawer" onClick={onMenuOpen}>
            <Menu size={21} aria-hidden="true" />
          </button>
          <div className="navbar-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search transactions..."
              aria-label="Search transactions"
            />
          </div>
        </div>

        <div className="navbar-right">
          <ThemeToggle className="navbar-theme-toggle" />
          <div className="notification-control" ref={notificationRef}>
            <button
              ref={notificationButtonRef}
              className="notification-button"
              type="button"
              aria-label="Notifications"
              aria-expanded={showNotifications}
              aria-controls="notification-panel"
              onClick={() => setShowNotifications((isOpen) => !isOpen)}
            >
              <Bell size={19} />
            </button>
            {showNotifications && (
              <section
                className="notification-panel"
                id="notification-panel"
                aria-label="Notifications"
              >
                <div className="notification-panel-heading">
                  <strong>Notifications</strong>
                  <span>Updates</span>
                </div>
                <div className="notification-empty-state">
                  <span className="notification-empty-icon">
                    <BellOff size={19} aria-hidden="true" />
                  </span>
                  <strong>No notifications to show</strong>
                  <p>Notification updates aren't available yet.</p>
                </div>
              </section>
            )}
          </div>

          {/* PROFILE BUTTON */}
          <button
            className="navbar-user"
            type="button"
            ref={navbarUserRef}
            onClick={() => setShowProfile(true)}
            aria-label="Open profile"
          >
            <div className="user-avatar">
              {currentUser?.name?.charAt(0).toUpperCase()}
            </div>

            <div className="user-info">
              <span className="user-name">
                {currentUser?.name}
              </span>

              <span className="user-account">
                Personal Account
              </span>
            </div>

            <ChevronDown className="navbar-user-chevron" size={15} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* PROFILE MODAL */}
      {showProfile && (
        <div
          className="profile-overlay"
          onClick={() => setShowProfile(false)}
        >
          <div
            className="profile-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              className="profile-close"
              type="button"
              onClick={() => setShowProfile(false)}
              aria-label="Close profile"
            >
              <X size={18} />
            </button>

            {/* Profile header */}
            <div className="profile-header">
              <div className="profile-avatar">
                {currentUser?.name?.charAt(0).toUpperCase()}
              </div>

              <div className="profile-user-info">
                <h2>{currentUser?.name}</h2>
                <p>{currentUser?.email}</p>
              </div>
            </div>

            <div className="profile-divider"></div>

            {/* Profile options */}
            <div className="profile-options">
              <button className="profile-option">
                <span className="profile-option-icon">
                  <User size={18} />
                </span>

                <span className="profile-option-text">
                  <strong>Profile</strong>
                  <small>Manage your account</small>
                </span>
              </button>

              <button className="profile-option">
                <span className="profile-option-icon">
                  <Settings size={18} />
                </span>

                <span className="profile-option-text">
                  <strong>Settings</strong>
                  <small>Manage your preferences</small>
                </span>
              </button>

              <Link className="profile-option profile-upgrade-option" to="/plans" onClick={() => setShowProfile(false)}>
                <span className="profile-option-icon"><Crown size={18} aria-hidden="true" /></span>
                <span className="profile-option-text"><strong>Upgrade to Pro</strong><small>Compare plans and features</small></span>
              </Link>
            </div>

            <div className="profile-divider"></div>

            {/* Logout */}
            <button
              className="profile-logout"
              type="button"
              onClick={handleLogoutClick}
            >
              <span className="profile-logout-icon">
                <LogOut size={18} />
              </span>

              <span>Log out</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default Navbar;
