import {
  LayoutDashboard,
  ArrowLeftRight,
  WalletCards,
  Sparkles,
  Settings,
} from "lucide-react";

export const navItems = [
  { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { name: "Transactions", path: "/transactions", icon: ArrowLeftRight },
  { name: "Accounts", path: "/accounts", icon: WalletCards },
  { name: "Insights", path: "/insights", icon: Sparkles },
  { name: "Settings", path: "/settings", icon: Settings },
];
