
import { useCallback, useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import "./Dashboard.css";

import SummaryCards from "./SummaryCards";
import CashFlow from "./CashFlow";
import SpendingBreakdown from "./SpendingBreakdown";
import RecentTransactions from "./RecentTransactions";
import { apiUrl } from "../../utils/api";

const API_URL = apiUrl("transactions");

function getStoredUserName() {
  const possibleKeys = ["user", "currentUser", "loggedInUser"];

  for (const key of possibleKeys) {
    try {
      const storedUser = localStorage.getItem(key);

      if (!storedUser) continue;

      const user = JSON.parse(storedUser);

      const name =
        user.name ||
        user.fullName ||
        user.username ||
        user.firstName;

      if (name && typeof name === "string") {
        return name.trim().split(/\s+/)[0];
      }
    } catch {
      // Ignore values that are not valid JSON.
    }
  }

  return "";
}

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getLocalDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function Dashboard({ currentUser }) {
  const [transactions, setTransactions] = useState([]);
  const [weeklyTransactions, setWeeklyTransactions] = useState([]);
  const [weeklyTransactionStatus, setWeeklyTransactionStatus] =
    useState("loading");
  const [userName, setUserName] = useState(() => currentUser?.name || getStoredUserName());
  const [greeting, setGreeting] = useState(getGreeting);
  const [currentPlan, setCurrentPlan] = useState(null);


  const fetchTransactions = useCallback(async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      setTransactions([]);
      return;
    }

    try {
      const response = await fetch(API_URL, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Unable to fetch transactions");
      }

      const data = await response.json();
      const transactionList = Array.isArray(data)
        ? data
        : Array.isArray(data?.transactions)
          ? data.transactions
          : null;
      if (!transactionList) {
        throw new Error("Transaction response has an invalid format");
      }

      setTransactions(transactionList);
    } catch (error) {
      console.error("Dashboard transaction fetch error:", error);
    }
  }, []);

  const fetchWeeklyTransactions = useCallback(async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      setWeeklyTransactions([]);
      setWeeklyTransactionStatus("error");
      return;
    }

    setWeeklyTransactionStatus("loading");
    try {
      const asOfDate = getLocalDateString(new Date());
      const response = await fetch(
        `${API_URL}/weekly?asOfDate=${asOfDate}`,
        {
          headers: {
            Authorization: ["Bearer", token].join(" "),
          },
        }
      );

      if (!response.ok) {
        throw new Error("Unable to fetch weekly transactions");
      }

      const data = await response.json();
      if (!Array.isArray(data?.transactions)) {
        throw new Error("Weekly transaction response has an invalid format");
      }
      setWeeklyTransactions(data.transactions);
      setWeeklyTransactionStatus("loaded");
    } catch (error) {
      console.error("Dashboard weekly transaction fetch error:", error);
      setWeeklyTransactionStatus("error");
    }
  }, []);

  const fetchSubscription = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const response = await fetch(apiUrl("payments/me"), { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) return;
      const data = await response.json();
      setCurrentPlan(data.entitlement?.plan || "Free");
    } catch (error) {
      console.error("Dashboard subscription fetch error:", error);
    }
  }, []);

  // The effect subscribes to browser events and performs the initial API sync.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchTransactions();
    fetchWeeklyTransactions();
    fetchSubscription();

    const refreshDashboard = () => {
      setUserName(currentUser?.name || getStoredUserName());
      setGreeting(getGreeting());
      fetchTransactions();
      fetchWeeklyTransactions();
      fetchSubscription();
    };

    window.addEventListener("focus", refreshDashboard);
    window.addEventListener("storage", refreshDashboard);

    return () => {
      window.removeEventListener("focus", refreshDashboard);
      window.removeEventListener("storage", refreshDashboard);
    };
  }, [
    currentUser?.name,
    fetchSubscription,
    fetchTransactions,
    fetchWeeklyTransactions,
  ]);

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1>
            {greeting}
            {userName ? `, ${userName}` : ""}.
          </h1>

          <p className="dashboard-subtitle">
            Here’s what’s happening with your money. Current plan:{" "}
            <span className="dashboard-plan-badge">{currentPlan || "Free"}</span>
          </p>
        </div>

        <button className="dashboard-date" type="button">
          <span>
            {new Date().toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </span>
          <CalendarDays size={16} aria-hidden="true" />
        </button>
      </div>

      <SummaryCards
        transactions={transactions}
        weeklyTransactions={weeklyTransactions}
        weeklyTransactionStatus={weeklyTransactionStatus}
      />

      <div className="dashboard-main-grid">
        <CashFlow transactions={transactions} />
        <SpendingBreakdown transactions={transactions} />
      </div>

      <RecentTransactions transactions={transactions} />
    </div>
  );
}

export default Dashboard;
