
import {
  FiArrowUpRight,
  FiArrowDownRight,
  FiDollarSign,
  FiMinus,
  FiTrendingUp,
} from "react-icons/fi";
import { getWeeklyPerformance } from "./weeklyPerformance";

const formatNaira = (amount) =>
  `₦${amount.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function SummaryCards({
  transactions = [],
  weeklyTransactions = [],
  weeklyTransactionStatus = "loading",
}) {
  const now = new Date();
  const weeklyPerformance = getWeeklyPerformance(weeklyTransactions, now, {
    status: weeklyTransactionStatus === "loaded"
      ? "loaded"
      : weeklyTransactionStatus === "error"
        ? "error"
        : "loading",
  });
  const income = transactions.reduce(
    (total, transaction) =>
      transaction.type === "income"
        ? total + Number(transaction.amount || 0)
        : total,
    0
  );

  const expenses = transactions.reduce(
    (total, transaction) =>
      transaction.type === "expense"
        ? total + Number(transaction.amount || 0)
        : total,
    0
  );

  const balance = income - expenses;

  const summaryData = [
    {
      title: "Total Balance",
      amount: formatNaira(balance),
      change: weeklyPerformance.balance,
      icon: <FiDollarSign />,
      type: "balance",
    },
    {
      title: "Total Income",
      amount: formatNaira(income),
      change: weeklyPerformance.income,
      icon: <FiArrowUpRight />,
      type: "income",
    },
    {
      title: "Total Expenses",
      amount: formatNaira(expenses),
      change: weeklyPerformance.expenses,
      icon: <FiArrowDownRight />,
      type: "expense",
    },
    {
      title: "Net Cash Flow",
      amount: formatNaira(income - expenses),
      change: weeklyPerformance.cashflow,
      icon: <FiTrendingUp />,
      type: "cashflow",
    },
  ];

  return (
    <section className="summary-cards">
      {summaryData.map((card) => (
        <div className={`summary-card ${card.type}`} key={card.title}>
          <div className="summary-card-top">
            <span className="summary-title">{card.title}</span>

            <div className="summary-icon">{card.icon}</div>
          </div>

          <h2>{card.amount}</h2>

          <div className={`summary-change ${card.change.tone}`}>
            {Number.isFinite(card.change.percentage) ? (
              <span className="summary-change-value">
                {card.change.direction === "up" ? (
                  <FiArrowUpRight aria-hidden="true" />
                ) : card.change.direction === "down" ? (
                  <FiArrowDownRight aria-hidden="true" />
                ) : (
                  <FiMinus aria-hidden="true" />
                )}
                {card.change.percentage.toFixed(1)}%
              </span>
            ) : (
              <span className="summary-change-message">{card.change.message}</span>
            )}
            <p>last week</p>
          </div>
        </div>
      ))}
    </section>
  );
}

export default SummaryCards;
