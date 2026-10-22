import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import {
  Search,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  MoreHorizontal,
  ChevronDown,
  X,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Pencil,
  Trash2,
  CalendarDays,
  ReceiptText,
  RefreshCw,
} from "lucide-react";

import "./Transactions.css";

import { apiUrl } from "../../utils/api";

const API_URL = apiUrl("transactions");

const getLocalDate = () => {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(now.getMonth() + 1).padStart(2, "0");

  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const initialForm = () => ({
  type: "expense",

  amount: "",

  category: "",

  description: "",

  date: getLocalDate(),
});

const formatAmount = (amount) =>
  `₦${Number(amount || 0).toLocaleString("en-NG", {
    minimumFractionDigits: 2,

    maximumFractionDigits: 2,
  })}`;

const formatDate = (date) => {
  if (!date) return "No date";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "Invalid date";

  return parsedDate.toLocaleDateString("en-NG", {
    day: "numeric",

    month: "short",

    year: "numeric",
  });
};

const getTransactionName = (transaction) => {
  if (!transaction) return "Transaction";

  if (transaction.description?.trim()) {
    return transaction.description.trim();
  }

  const category = transaction.category || "Uncategorized";

  return `${category} ${transaction.type === "income" ? "income" : "expense"}`;
};

const getTransactionDateInput = (date) => {
  if (!date) return getLocalDate();

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return getLocalDate();

  const year = parsedDate.getFullYear();

  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");

  const day = String(parsedDate.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getErrorMessage = (data, fallback) =>
  data?.message || data?.error || fallback;

// Available expense categories.

const EXPENSE_CATEGORIES = [
  "Food & Dining",

  "Transport",

  "Shopping",

  "Bills & Utilities",

  "Housing & Rent",

  "Health",

  "Entertainment",

  "Education",

  "Family",

  "Personal Care",

  "Subscriptions",

  "Other",
];

// Available income categories.

const INCOME_CATEGORIES = [
  "Salary",

  "Business",

  "Freelance",

  "Investments",

  "Gifts",

  "Refund",

  "Other",
];

function Transactions() {
  const [transactions, setTransactions] = useState([]);

  const [isLoading, setIsLoading] = useState(true);

  const [isRefreshing, setIsRefreshing] = useState(false);

  const [fetchError, setFetchError] = useState("");

  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState(initialForm);

  const [isSaving, setIsSaving] = useState(false);

  const [formError, setFormError] = useState("");

  const [successMessage, setSuccessMessage] = useState("");

  const [editingTransaction, setEditingTransaction] = useState(null);

  const [selectedTransaction, setSelectedTransaction] = useState(null);

  const [transactionToDelete, setTransactionToDelete] = useState(null);

  const [isDeleting, setIsDeleting] = useState(false);

  const [deleteError, setDeleteError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");

  const [typeFilter, setTypeFilter] = useState("all");

  // Fetch the authenticated user's transactions.

  const fetchTransactions = useCallback(
    async (showRefreshIndicator = false) => {
      if (showRefreshIndicator) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      setFetchError("");

      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        const response = await fetch(API_URL, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            getErrorMessage(
              data,

              "Unable to load your transactions.",
            ),
          );
        }

        const transactionList = Array.isArray(data)
          ? data
          : Array.isArray(data.transactions)
            ? data.transactions
            : [];

        setTransactions(transactionList);
      } catch (error) {
        setFetchError(
          error.message || "Something went wrong while loading transactions.",
        );
      } finally {
        setIsLoading(false);

        setIsRefreshing(false);
      }
    },

    [],
  );

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // Open a fresh form for a new manual transaction.

  const openAddModal = () => {
    setEditingTransaction(null);

    setForm(initialForm());

    setFormError("");

    setSuccessMessage("");

    setShowModal(true);
  };

  // Open the form with an existing manual transaction's details.

  const startEditingTransaction = (transaction) => {
    if (!transaction || transaction.source === "bank") return;

    setEditingTransaction(transaction);

    setForm({
      type: transaction.type || "expense",

      amount: String(transaction.amount ?? ""),

      category: transaction.category || "",

      description: transaction.description || "",

      date: getTransactionDateInput(transaction.date),
    });

    setFormError("");

    setSuccessMessage("");

    setSelectedTransaction(null);

    setShowModal(true);
  };

  const closeFormModal = () => {
    if (isSaving) return;

    setShowModal(false);

    setEditingTransaction(null);

    setForm(initialForm());

    setFormError("");

    setSuccessMessage("");
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((previousForm) => ({
      ...previousForm,

      [name]: value,
    }));

    if (formError) setFormError("");
  };

  // Create or update a transaction.

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (isSaving) return;

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Enter an amount greater than zero.");

      return;
    }

    if (!form.category.trim()) {
      setFormError("Please select a transaction category.");

      return;
    }

    if (!form.date) {
      setFormError("Please select a transaction date.");

      return;
    }

    setIsSaving(true);

    setFormError("");

    setSuccessMessage("");

    const isEditing = Boolean(editingTransaction);

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const url = isEditing ? `${API_URL}/${editingTransaction._id}` : API_URL;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",

        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${token}`,
        },

        body: JSON.stringify({
          type: form.type,

          amount,

          category: form.category.trim(),

          description: form.description.trim(),

          date: form.date,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,

            `Unable to ${isEditing ? "update" : "create"} transaction.`,
          ),
        );
      }

      setSuccessMessage(
        isEditing
          ? "Transaction updated successfully!"
          : "Transaction created successfully!",
      );

      setEditingTransaction(null);

      setForm(initialForm());

      // Refresh the list and totals from MongoDB.

      await fetchTransactions();
    } catch (error) {
      setFormError(error.message || "Something went wrong. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  // Open the custom delete confirmation modal.

  const requestDeleteTransaction = (transaction) => {
    if (!transaction || transaction.source === "bank") return;

    setSelectedTransaction(null);

    setDeleteError("");

    setTransactionToDelete(transaction);
  };

  const closeDeleteModal = () => {
    if (isDeleting) return;

    setTransactionToDelete(null);

    setDeleteError("");
  };

  // Delete a manual transaction through the protected backend.

  const handleDeleteTransaction = async () => {
    if (!transactionToDelete || isDeleting) return;

    setIsDeleting(true);

    setDeleteError("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const response = await fetch(
        `${API_URL}/${transactionToDelete._id}`,

        {
          method: "DELETE",

          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,

            "Unable to delete this transaction.",
          ),
        );
      }

      // Remove it from the UI after the backend confirms deletion.

      setTransactions((previousTransactions) =>
        previousTransactions.filter(
          (transaction) => transaction._id !== transactionToDelete._id,
        ),
      );

      setTransactionToDelete(null);

      setSelectedTransaction(null);

      setDeleteError("");

      // Re-fetch the authoritative list and totals.

      await fetchTransactions();
    } catch (error) {
      setDeleteError(
        error.message || "Something went wrong. Please try again.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  // Escape closes the topmost available modal.

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;

      if (isSaving || isDeleting) return;

      if (transactionToDelete) {
        closeDeleteModal();

        return;
      }

      if (showModal) {
        closeFormModal();

        return;
      }

      if (selectedTransaction) {
        setSelectedTransaction(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    isSaving,

    isDeleting,

    transactionToDelete,

    showModal,

    selectedTransaction,
  ]);

  // Search and type filter.

  const filteredTransactions = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return transactions

      .filter((transaction) => {
        if (typeFilter !== "all" && transaction.type !== typeFilter) {
          return false;
        }

        if (!normalizedSearch) return true;

        const searchableText = [
          transaction.description,

          transaction.category,

          transaction.type,

          transaction.source,

          transaction.bankAccountId,

          transaction._id,
        ]

          .filter(Boolean)

          .join(" ")

          .toLowerCase();

        return searchableText.includes(normalizedSearch);
      })

      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, searchTerm, typeFilter]);

  // Derive the current month's totals from actual transaction data.

  const monthlyTotals = useMemo(() => {
    const now = new Date();

    const monthStart = new Date(
      now.getFullYear(),

      now.getMonth(),

      1,
    );

    const nextMonthStart = new Date(
      now.getFullYear(),

      now.getMonth() + 1,

      1,
    );

    const currentMonthTransactions = transactions.filter((transaction) => {
      const transactionDate = new Date(transaction.date);

      return (
        !Number.isNaN(transactionDate.getTime()) &&
        transactionDate >= monthStart &&
        transactionDate < nextMonthStart
      );
    });

    const income = currentMonthTransactions

      .filter((transaction) => transaction.type === "income")

      .reduce(
        (total, transaction) => total + Number(transaction.amount || 0),

        0,
      );

    const expenses = currentMonthTransactions

      .filter((transaction) => transaction.type === "expense")

      .reduce(
        (total, transaction) => total + Number(transaction.amount || 0),

        0,
      );

    return {
      income,

      expenses,

      net: income - expenses,

      count: currentMonthTransactions.length,
    };
  }, [transactions]);

  const isFormEditing = Boolean(editingTransaction);

  return (
    <div className="transactions-page">
      {/* Page heading */}

      <div className="transactions-header">
        <div>
          <p className="transactions-eyebrow">YOUR FINANCES</p>

          <h1>Transactions</h1>

          <p className="transactions-subtitle">
            Track and manage your income and expenses.
          </p>
        </div>

        <button
          type="button"
          className="add-transaction-btn"
          onClick={openAddModal}
        >
          <Plus size={18} />

          <span>Add Transaction</span>
        </button>
      </div>

      {/* Monthly summary */}

      <div className="transactions-summary-grid">
        <div className="transaction-summary-card">
          <div className="transaction-summary-top">
            <span>Monthly Income</span>

            <div className="transaction-summary-icon income-summary-icon">
              <ArrowDownLeft size={19} />
            </div>
          </div>

          <h2>{formatAmount(monthlyTotals.income)}</h2>

          <p>Income recorded this month</p>
        </div>

        <div className="transaction-summary-card">
          <div className="transaction-summary-top">
            <span>Monthly Expenses</span>

            <div className="transaction-summary-icon expense-summary-icon">
              <ArrowUpRight size={19} />
            </div>
          </div>

          <h2>{formatAmount(monthlyTotals.expenses)}</h2>

          <p>Expenses recorded this month</p>
        </div>

        <div className="transaction-summary-card">
          <div className="transaction-summary-top">
            <span>Net Cash Flow</span>

            <div className="transaction-summary-icon net-summary-icon">
              <ReceiptText size={19} />
            </div>
          </div>

          <h2
            className={
              monthlyTotals.net < 0
                ? "negative-transaction-total"
                : "positive-transaction-total"
            }
          >
            {formatAmount(monthlyTotals.net)}
          </h2>

          <p>Income minus expenses this month</p>
        </div>
      </div>

      {/* Transaction list */}

      <section className="transactions-table-section">
        <div className="transactions-list-header">
          <div>
            <h2>All Transactions</h2>

            <p>
              {filteredTransactions.length}{" "}
              {filteredTransactions.length === 1
                ? "transaction"
                : "transactions"}
              {` · ${monthlyTotals.count} this month`}
            </p>
          </div>

          <button
            type="button"
            className="transactions-refresh-btn"
            onClick={() => fetchTransactions(true)}
            disabled={isLoading || isRefreshing}
            aria-label="Refresh transactions"
            title="Refresh transactions"
          >
            <RefreshCw size={16} className={isRefreshing ? "spin-icon" : ""} />

            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>

        {/* Search and filter */}

        <div className="transactions-toolbar">
          <div className="transactions-search">
            <Search size={18} />

            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search transactions..."
              aria-label="Search transactions"
            />

            {searchTerm && (
              <button
                type="button"
                className="clear-search-btn"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="transactions-filter">
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              aria-label="Filter by transaction type"
            >
              <option value="all">All transactions</option>

              <option value="income">Income</option>

              <option value="expense">Expenses</option>
            </select>

            <ChevronDown size={16} />
          </div>
        </div>

        {fetchError && (
          <div className="transactions-error-banner" role="alert">
            <AlertCircle size={18} />

            <span>{fetchError}</span>

            <button type="button" onClick={() => fetchTransactions()}>
              Try again
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="transactions-loading">
            <LoaderCircle size={26} className="spin-icon" />

            <p>Loading your transactions...</p>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="transactions-empty-state">
            <div className="transactions-empty-icon">
              <ReceiptText size={26} />
            </div>

            <h3>
              {transactions.length === 0
                ? "No transactions yet"
                : "No matching transactions"}
            </h3>

            <p>
              {transactions.length === 0
                ? "Add your first transaction to start tracking your finances."
                : "Try another search term or change the transaction filter."}
            </p>

            {transactions.length === 0 && (
              <button
                type="button"
                className="add-transaction-btn"
                onClick={openAddModal}
              >
                <Plus size={17} />
                Add your first transaction
              </button>
            )}
          </div>
        ) : (
          <div className="transactions-table-wrapper">
            <table className="transactions-table">
              <thead>
                <tr>
                  <th>Transaction</th>

                  <th>Category</th>

                  <th>Date</th>

                  <th>Source</th>

                  <th>Amount</th>

                  <th aria-label="Actions"></th>
                </tr>
              </thead>

              <tbody>
                {filteredTransactions.map((transaction) => (
                  <tr key={transaction._id}>
                    <td>
                      <button
                        type="button"
                        className="transaction-name-button"
                        onClick={() => setSelectedTransaction(transaction)}
                      >
                        <span
                          className={`transaction-type-icon ${
                            transaction.type === "income"
                              ? "income-transaction-icon"
                              : "expense-transaction-icon"
                          }`}
                        >
                          {transaction.type === "income" ? (
                            <ArrowDownLeft size={18} />
                          ) : (
                            <ArrowUpRight size={18} />
                          )}
                        </span>

                        <span className="transaction-name-content">
                          <span className="transaction-name">
                            {getTransactionName(transaction)}
                          </span>

                          <span className="transaction-description">
                            {transaction.type === "income"
                              ? "Income"
                              : "Expense"}
                          </span>
                        </span>
                      </button>
                    </td>

                    <td>
                      <span className="transaction-category">
                        {transaction.category || "Uncategorized"}
                      </span>
                    </td>

                    <td className="transaction-date">
                      {formatDate(transaction.date)}
                    </td>

                    <td>
                      <span
                        className={`transaction-source-badge ${
                          transaction.source === "bank"
                            ? "bank-source-badge"
                            : "manual-source-badge"
                        }`}
                      >
                        {transaction.source === "bank" ? "Bank" : "Manual"}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`transaction-amount ${
                          transaction.type === "income"
                            ? "income-amount"
                            : "expense-amount"
                        }`}
                      >
                        {transaction.type === "income" ? "+" : "-"}

                        {formatAmount(transaction.amount)}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="transaction-more-btn"
                        aria-label={`View actions for ${getTransactionName(
                          transaction,
                        )}`}
                        title="View transaction"
                        onClick={() => setSelectedTransaction(transaction)}
                      >
                        <MoreHorizontal size={19} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit transaction modal */}

      {showModal &&
        createPortal(
          <div
            className="transaction-modal-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isSaving) {
                closeFormModal();
              }
            }}
          >
            <div
              className="transaction-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="transaction-form-title"
            >
              <div className="transaction-modal-header">
                <div>
                  <p className="modal-eyebrow">
                    {isFormEditing ? "UPDATE RECORD" : "NEW RECORD"}
                  </p>

                  <h2 id="transaction-form-title">
                    {isFormEditing ? "Edit Transaction" : "Add Transaction"}
                  </h2>

                  <p className="transaction-modal-subtitle">
                    {isFormEditing
                      ? "Update the details of this transaction."
                      : "Enter the details of your transaction below."}
                  </p>
                </div>

                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={closeFormModal}
                  disabled={isSaving}
                  aria-label="Close transaction form"
                >
                  <X size={20} />
                </button>
              </div>

              {successMessage ? (
                <div className="transaction-success-state">
                  <div className="success-icon">
                    <CheckCircle2 size={30} />
                  </div>

                  <h3>Success!</h3>

                  <p>{successMessage}</p>

                  <button
                    type="button"
                    className="modal-submit-btn"
                    onClick={closeFormModal}
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form className="transaction-form" onSubmit={handleSubmit}>
                  <div className="transaction-type-picker">
                    <button
                      type="button"
                      className={`type-option ${
                        form.type === "expense" ? "active" : ""
                      }`}
                      onClick={() =>
                        setForm((previousForm) => ({
                          ...previousForm,

                          type: "expense",

                          category: "",
                        }))
                      }
                      disabled={isSaving}
                    >
                      <ArrowUpRight size={17} />
                      Expense
                    </button>

                    <button
                      type="button"
                      className={`type-option ${
                        form.type === "income" ? "active" : ""
                      }`}
                      onClick={() =>
                        setForm((previousForm) => ({
                          ...previousForm,

                          type: "income",

                          category: "",
                        }))
                      }
                      disabled={isSaving}
                    >
                      <ArrowDownLeft size={17} />
                      Income
                    </button>
                  </div>

                  <div className="form-field">
                    <label htmlFor="transaction-amount">Amount (₦)</label>

                    <div className="amount-input-wrap">
                      <span>₦</span>

                      <input
                        id="transaction-amount"
                        name="amount"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={form.amount}
                        onChange={handleFormChange}
                        placeholder="0.00"
                        required
                        disabled={isSaving}
                      />
                    </div>
                  </div>

                  {/* Restored Category dropdown */}

                  <div className="form-field">
                    <label htmlFor="transaction-category">Category</label>

                    <select
                      id="transaction-category"
                      name="category"
                      value={form.category}
                      onChange={handleFormChange}
                      required
                      disabled={isSaving}
                    >
                      <option value="" disabled>
                        Select a category
                      </option>

                      {/* Keep an older category available when editing */}

                      {form.category &&
                        !(
                          form.type === "income"
                            ? INCOME_CATEGORIES
                            : EXPENSE_CATEGORIES
                        ).includes(form.category) && (
                          <option value={form.category}>{form.category}</option>
                        )}

                      {(form.type === "income"
                        ? INCOME_CATEGORIES
                        : EXPENSE_CATEGORIES
                      ).map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="transaction-description">Description</label>

                    <input
                      id="transaction-description"
                      name="description"
                      type="text"
                      value={form.description}
                      onChange={handleFormChange}
                      placeholder="What was this transaction for?"
                      disabled={isSaving}
                    />
                  </div>

                  <div className="form-field">
                    <label htmlFor="transaction-date">Date</label>

                    <div className="date-input-wrap">
                      <CalendarDays size={17} />

                      <input
                        id="transaction-date"
                        name="date"
                        type="date"
                        value={form.date}
                        onChange={handleFormChange}
                        required
                        disabled={isSaving}
                      />
                    </div>
                  </div>

                  {formError && (
                    <div className="form-error-message" role="alert">
                      <AlertCircle size={17} />

                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="transaction-form-actions">
                    <button
                      type="button"
                      className="modal-cancel-btn"
                      onClick={closeFormModal}
                      disabled={isSaving}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="modal-submit-btn"
                      disabled={isSaving}
                    >
                      {isSaving ? (
                        <>
                          <LoaderCircle size={17} className="spin-icon" />
                          Saving...
                        </>
                      ) : isFormEditing ? (
                        "Save Changes"
                      ) : (
                        "Add Transaction"
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>,

          document.body,
        )}

      {/* Transaction details modal */}

      {selectedTransaction && (
        <div
          className="transaction-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedTransaction(null);
            }
          }}
        >
          <div
            className="transaction-modal transaction-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-details-title"
          >
            <div className="transaction-modal-header">
              <div>
                <p className="modal-eyebrow">TRANSACTION DETAILS</p>

                <h2 id="transaction-details-title">Transaction Details</h2>
              </div>

              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedTransaction(null)}
                aria-label="Close transaction details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="transaction-details-content">
              <div
                className={`transaction-details-icon ${
                  selectedTransaction.type === "income"
                    ? "income-transaction-icon"
                    : "expense-transaction-icon"
                }`}
              >
                {selectedTransaction.type === "income" ? (
                  <ArrowDownLeft size={24} />
                ) : (
                  <ArrowUpRight size={24} />
                )}
              </div>

              <p className="transaction-details-description">
                {getTransactionName(selectedTransaction)}
              </p>

              <h3
                className={`transaction-details-amount ${
                  selectedTransaction.type === "income"
                    ? "income-amount"
                    : "expense-amount"
                }`}
              >
                {selectedTransaction.type === "income" ? "+" : "-"}

                {formatAmount(selectedTransaction.amount)}
              </h3>

              <div className="transaction-details-status">
                <span
                  className={`transaction-source-badge ${
                    selectedTransaction.source === "bank"
                      ? "bank-source-badge"
                      : "manual-source-badge"
                  }`}
                >
                  {selectedTransaction.source === "bank"
                    ? "Bank imported"
                    : "Manual transaction"}
                </span>

                <span className="transaction-category">
                  {selectedTransaction.category || "Uncategorized"}
                </span>
              </div>

              <div className="transaction-details-divider" />

              <div className="transaction-detail-row">
                <span>Type</span>

                <strong>
                  {selectedTransaction.type === "income" ? "Income" : "Expense"}
                </strong>
              </div>

              <div className="transaction-detail-row">
                <span>Category</span>

                <strong>
                  {selectedTransaction.category || "Uncategorized"}
                </strong>
              </div>

              <div className="transaction-detail-row">
                <span>Date</span>

                <strong>{formatDate(selectedTransaction.date)}</strong>
              </div>

              <div className="transaction-detail-row">
                <span>Source</span>

                <strong>
                  {selectedTransaction.source === "bank" ? "Bank" : "Manual"}
                </strong>
              </div>

              <div className="transaction-detail-row">
                <span>Category status</span>

                <strong>
                  {selectedTransaction.categoryStatus === "confirmed"
                    ? "Confirmed"
                    : "Pending review"}
                </strong>
              </div>

              {selectedTransaction.bankAccountId && (
                <div className="transaction-detail-row">
                  <span>Bank account</span>

                  <strong>{selectedTransaction.bankAccountId}</strong>
                </div>
              )}

              {selectedTransaction.createdAt && (
                <div className="transaction-detail-row">
                  <span>Created</span>

                  <strong>{formatDate(selectedTransaction.createdAt)}</strong>
                </div>
              )}

              {/* <div className="transaction-details-divider" /> */}

              {selectedTransaction.source !== "bank" ? (
                <div className="transaction-management-actions">
                  <button
                    type="button"
                    className="transaction-edit-btn"
                    onClick={() => startEditingTransaction(selectedTransaction)}
                  >
                    <Pencil size={16} />
                    Edit Transaction
                  </button>

                  <button
                    type="button"
                    className="transaction-delete-btn"
                    onClick={() =>
                      requestDeleteTransaction(selectedTransaction)
                    }
                  >
                    <Trash2 size={16} />
                    Delete Transaction
                  </button>
                </div>
              ) : (
                <p className="bank-transaction-notice">
                  This transaction was imported from a bank and cannot be edited
                  or deleted through manual transaction management.
                </p>
              )}

              <button
                type="button"
                className="transaction-details-done"
                onClick={() => setSelectedTransaction(null)}
              >
                Close
              </button>

              {/* {selectedTransaction._id && (

                <p className="transaction-details-id">

                  Reference: {selectedTransaction._id}

                </p>

              )} */}
            </div>
          </div>
        </div>
      )}

      {/* Custom delete confirmation modal */}

      {transactionToDelete && (
        <div
          className="transaction-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDeleting) {
              closeDeleteModal();
            }
          }}
        >
          <div
            className="transaction-modal delete-confirmation-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-confirmation-title"
          >
            <div className="transaction-modal-header">
              <div>
                <p className="modal-eyebrow">CONFIRM ACTION</p>

                <h2 id="delete-confirmation-title">Delete Transaction?</h2>
              </div>

              <button
                type="button"
                className="modal-close-btn"
                onClick={closeDeleteModal}
                disabled={isDeleting}
                aria-label="Close confirmation"
              >
                <X size={20} />
              </button>
            </div>

            <div className="delete-confirmation-content">
              <div className="delete-warning-icon">
                <AlertCircle size={25} />
              </div>

              <p>
                Are you sure you want to delete{" "}
                <strong>{getTransactionName(transactionToDelete)}</strong>?
              </p>

              <p className="delete-confirmation-note">
                This action cannot be undone.
              </p>

              {deleteError && (
                <div className="form-error-message" role="alert">
                  <AlertCircle size={17} />

                  <span>{deleteError}</span>
                </div>
              )}

              <div className="transaction-form-actions">
                <button
                  type="button"
                  className="modal-cancel-btn"
                  onClick={closeDeleteModal}
                  disabled={isDeleting}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="confirm-delete-btn"
                  onClick={handleDeleteTransaction}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <LoaderCircle size={17} className="spin-icon" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 size={16} />
                      Yes, Delete
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Transactions;
