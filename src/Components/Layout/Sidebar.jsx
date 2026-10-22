import { Link, NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ArrowLeftRight,
  WalletCards,
  Sparkles,
  Settings,
  LogOut,
  Crown,
} from "lucide-react";
import "./Sidebar.css";
import BrandLogo from "../Brand/BrandLogo";

const navItems = [
  {
    name: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Transactions",
    path: "/transactions",
    icon: ArrowLeftRight,
  },
  {
    name: "Accounts",
    path: "/accounts",
    icon: WalletCards,
  },
  {
    name: "Insights",
    path: "/insights",
    icon: Sparkles,
  },
  {
    name: "Settings",
    path: "/settings",
    icon: Settings,
  },
];

function Sidebar({ onLogoutRequest }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <BrandLogo variant="icon" className="brand-icon-logo" alt="" />
        <span>FinTrack</span>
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
            >
              <Icon size={20} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      <section className="sidebar-upgrade" aria-label="Upgrade to Pro">
        <span className="sidebar-upgrade-icon"><Crown size={16} aria-hidden="true" /></span>
        <h2>Upgrade to Pro</h2>
        <p>Get more room for your transactions and insights.</p>
        <Link to="/plans" className="sidebar-upgrade-link">Explore plans <span aria-hidden="true">→</span></Link>
      </section>

      <button className="logout-button" type="button" onClick={onLogoutRequest}>
        <LogOut size={20} />
        <span>Logout</span>
      </button>
    </aside>
  );
}

export default Sidebar;
