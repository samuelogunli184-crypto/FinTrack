import { useCallback, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import LogoutConfirmation from "./LogoutConfirmation";
import "./Layout.css";

function Layout({ handleLogout, currentUser }) {
  const location = useLocation();
  const logoutTriggerRef = useRef(null);
  const [confirmingLogout, setConfirmingLogout] = useState(false);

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

  return (
    <div className="app-layout">
      <Sidebar onLogoutRequest={requestLogout} />

      <div className="app-main">
        <Navbar
          onLogoutRequest={requestLogout}
          currentUser={currentUser}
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