import { useEffect, useRef } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  LogOut,
  Crown,
  X,
  ArrowRight,
} from "lucide-react";
import "./Sidebar.css";
import BrandLogo from "../Brand/BrandLogo";
import { navItems } from "./sidebarNavigation";

function Sidebar({ mobileNavOpen = false, onMobileClose = () => {}, onLogoutRequest }) {
  const sidebarRef = useRef(null);
  const mobileCloseRef = useRef(null);

  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar) return undefined;
    const isMobile = window.matchMedia("(max-width: 800px)").matches;
    sidebar.inert = isMobile && !mobileNavOpen;
    if (!mobileNavOpen) return undefined;
    mobileCloseRef.current?.focus();
    const handleKeyDown = event => {
      if (event.key !== "Tab") return;
      const focusable = [...sidebar.querySelectorAll("a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex='-1'])")];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    sidebar.addEventListener("keydown", handleKeyDown);
    return () => sidebar.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen]);

  return (
    <aside ref={sidebarRef} id="mobile-navigation-drawer" className={`sidebar${mobileNavOpen ? " mobile-drawer-open" : ""}`} aria-label="Dashboard navigation">
      <div className="sidebar-brand">
        <BrandLogo variant="icon" className="brand-icon-logo" alt="" />
        <span>FinTrack</span>
        <button ref={mobileCloseRef} className="mobile-drawer-close" type="button" aria-label="Close navigation" onClick={onMobileClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <nav className="sidebar-nav"> 
        {navItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
              onClick={onMobileClose}
            >
              <Icon size={20} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      <section className="sidebar-upgrade" aria-label="Upgrade to Pro" onClick={event => { if (event.target.closest("a")) onMobileClose(); }}>
        <span className="sidebar-upgrade-icon"><Crown size={16} aria-hidden="true" /></span>
        <h2>Upgrade to Pro</h2>
        <p>Get more room for your transactions and insights.</p>
        <Link to="/plans" className="sidebar-upgrade-link">Explore plans <ArrowRight size={14} aria-hidden="true" /></Link>
      </section>

      <button className="logout-button" type="button" onClick={event => { onMobileClose(); onLogoutRequest(event); }}>
        <LogOut size={20} />
        <span>Logout</span>
      </button>
    </aside>
  );
}

export default Sidebar;
