import { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import LogoutConfirmation from "./LogoutConfirmation";
import "./Layout.css";

function Layout({ handleLogout, currentUser }) {
  const location = useLocation();
  const logoutTriggerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const requestLogout = useCallback((event, returnFocusTarget) => {
    logoutTriggerRef.current = returnFocusTarget || event.currentTarget;
    setConfirmingLogout(true);
  }, []);

  const cancelLogout = useCallback(() => {
    setConfirmingLogout(false);
    window.requestAnimationFrame(() => {
      if (logoutTriggerRef.current?.isConnected) logoutTriggerRef.current.focus();
    });
  }, []);

  const confirmLogout = useCallback(() => {
    setConfirmingLogout(false);
    handleLogout();
  }, [handleLogout]);

  const closeMobileNav = useCallback(() => {
    setMobileNavOpen(false);
    if (!window.matchMedia("(max-width: 800px)").matches) return;
    window.requestAnimationFrame(() => menuButtonRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const handleKeyDown = event => {
      if (event.key === "Escape") closeMobileNav();
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [closeMobileNav, mobileNavOpen]);

  return (
    <div className="app-layout">
      <Sidebar mobileNavOpen={mobileNavOpen} onMobileClose={closeMobileNav} onLogoutRequest={requestLogout} />

      {mobileNavOpen && <button className="mobile-drawer-backdrop" type="button" aria-label="Close navigation" onClick={closeMobileNav} />}

      <div className="app-main">
        <Navbar
          onLogoutRequest={requestLogout}
          currentUser={currentUser}
          menuButtonRef={menuButtonRef}
          mobileNavOpen={mobileNavOpen}
          onMenuOpen={() => setMobileNavOpen(true)}
        />

        <main className="page-content">
          <div key={location.pathname} className="route-transition">
            <Outlet />
          </div>
        </main>
      </div>
      {confirmingLogout && (
        <LogoutConfirmation
          onCancel={cancelLogout}
          onConfirm={confirmLogout}
        />
      )}
    </div>
  );
}

export default Layout;
