
import {
  FiArrowDownLeft,
  FiArrowUpRight,
  FiMoreHorizontal,
} from "react-icons/fi";

function RecentTransactions({ transactions = [] }) {
  const recentTransactions = [...transactions]
    .sort((a, b) => {
      const dateA = new Date(a.date || a.createdAt).getTime();
      const dateB = new Date(b.date || b.createdAt).getTime();

      return dateB - dateA;
    })
    .slice(0, 5);

  return (
    <section className="dashboard-panel transactions-panel">
      <div className="panel-header">
        <div>
          <p className="panel-label">ACTIVITY</p>
          <h2>Recent transactions</h2>
        </div>

        <button className="view-all">
          View all
          <FiArrowUpRight />
        </button>
      </div>

      <div className="transactions-table">
        <div className="transaction-row transaction-heading">
          <span>TRANSACTION</span>
          <span>CATEGORY</span>
          <span>DATE</span>
          <span>AMOUNT</span>
          <span></span>
        </div>

        {recentTransactions.map((transaction) => {
          const isIncome = transaction.type === "income";
          const date = new Date(transaction.date || transaction.createdAt);
          const validDate = !Number.isNaN(date.getTime());
          const amount = Number(transaction.amount) || 0;

          return (
            <div className="transaction-row" key={transaction._id}>
              <div className="transaction-name">
                <div
                  className={`transaction-icon ${isIncome ? "income" : "expense"
                    }`}
                >
                  {isIncome ? <FiArrowDownLeft /> : <FiArrowUpRight />}
                </div>

                <strong>
                  {transaction.description?.trim() ||
                    transaction.category ||
                    "Transaction"}
                </strong>
              </div>

              <span className="transaction-category">
                {transaction.category || "Uncategorized"}
              </span>

              <span className="transaction-date">
                {validDate
                  ? date.toLocaleDateString("en-US", {
                    month: "short",
                    day: "2-digit",
                    year: "numeric",
                  })
                  : "—"}
              </span>


              <span
                className={`transaction-amount ${isIncome ? "income" : "expense"
                  }`}
              >
                {isIncome ? "+" : "-"}
                <span className="transaction-amount-full">
                  {`₦${amount.toLocaleString("en-NG", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}
                </span>
                <span className="transaction-amount-mobile">
                  {`₦${amount.toLocaleString("en-NG", {
                    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
                    maximumFractionDigits: 2,
                  })}`}
                </span>
              </span>


              <button
                className="transaction-more"
                aria-label="Transaction options"
                type="button"
              >
                <FiMoreHorizontal />
              </button>
            </div>
          );
        })}

        {recentTransactions.length === 0 && (
          <p>No transactions recorded yet.</p>
        )}
      </div>
    </section>
  );
}

export default RecentTransactions;
