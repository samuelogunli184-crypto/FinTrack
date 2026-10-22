
import { FiMoreHorizontal } from "react-icons/fi";
import { useTheme } from "../Theme/ThemeContext";

const formatNaira = (amount) =>
  `₦${amount.toLocaleString("en-NG", {
    maximumFractionDigits: 2,
  })}`;

const categoryClasses = [
  "food",
  "transport",
  "shopping",
  "bills",
  "others",
];

const darkChartColors = [
  "#22C55E",
  "#3B82F6",
  "#A855F7",
  "#F59E0B",
  "#94A3B8"
];
const lightChartColors = ["#6958E8", "#988AF2", "#5142BD", "#B9AEF7", "#7C7895"];

function SpendingBreakdown({ transactions = [] }) {
  const { theme } = useTheme();
  const chartColors = theme === "light" ? lightChartColors : darkChartColors;
  const now = new Date();

  const expenses = transactions.filter((transaction) => {
    const date = new Date(transaction.date);

    return (
      transaction.type === "expense" &&
      !Number.isNaN(date.getTime()) &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear()
    );
  });

  const categoryTotals = expenses.reduce((totals, transaction) => {
    const name = transaction.category?.trim() || "Uncategorized";
    totals[name] = (totals[name] || 0) + (Number(transaction.amount) || 0);
    return totals;
  }, {});

  const totalSpent = expenses.reduce(
    (sum, transaction) => sum + (Number(transaction.amount) || 0),
    0
  );

  const categories = Object.entries(categoryTotals)
    .map(([name, amount]) => ({
      name,
      amount,
      percentage: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const visibleCategories = categories.slice(0, 5);

  let currentPercentage = 0;

  const gradientParts = visibleCategories.map((category, index) => {
    const start = currentPercentage;
    currentPercentage += category.percentage;
    const end = currentPercentage;

    return `${chartColors[index % chartColors.length]} ${start}% ${end}%`;
  });

  const circleBackground =
    totalSpent > 0
      ? `conic-gradient(${gradientParts.join(", ")})`
      : undefined;

  return (
    <section className="dashboard-panel spending-panel">
      <div className="panel-header">
        <div>
          <p className="panel-label">SPENDING</p>
          <h2>Where your money goes</h2>
        </div>

        <button className="more-button">
          <FiMoreHorizontal />
        </button>
      </div>

      <div className="spending-content">
        <div
          className="spending-circle"
          style={
            circleBackground
              ? { background: circleBackground }
              : undefined
          }
        >
          <div className="circle-inner">
            <strong>{formatNaira(totalSpent)}</strong>
            <span>Total spent</span>
          </div>
        </div>

        <div className="category-list">
          {visibleCategories.length > 0 ? (
            visibleCategories.map((category, index) => (
              <div className="category-item" key={category.name}>
                <div className="category-info">
                  <span
                    className={`category-dot ${
                      categoryClasses[index % categoryClasses.length]
                    }`}
                    style={{
                      backgroundColor:
                        chartColors[index % chartColors.length],
                    }}
                  ></span>

                  <div>
                    <strong>{category.name}</strong>
                    <small>
                      {category.percentage.toLocaleString("en-NG", {
                        maximumFractionDigits: 1,
                      })}
                      %
                    </small>
                  </div>
                </div>

                <span className="category-amount">
                  {formatNaira(category.amount)}
                </span>
              </div>
            ))
          ) : (
            <p>No expenses recorded this month.</p>
          )}
        </div>
      </div>
    </section>
  );
}

export default SpendingBreakdown;
