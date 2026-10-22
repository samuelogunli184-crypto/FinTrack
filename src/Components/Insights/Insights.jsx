import { useCallback, useEffect, useMemo, useState } from "react";
import { apiUrl } from "../../utils/api";
import { ArrowDownLeft, ArrowUpRight, Bot, CircleAlert, Lightbulb, LoaderCircle, RefreshCw, Send, Sparkles, WalletCards } from "lucide-react";
import "./Insights.css";

const formatMoney = amount => {
  const value = Number(amount) || 0;
  const formatted = Math.abs(value).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${value < 0 ? "-" : ""}\u20A6${formatted}`;
};
const validDate = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

function Insights() {
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const now = useMemo(() => new Date(), []);
  const periodLabel = now.toLocaleDateString("en-NG", { month: "long", year: "numeric" });

  const fetchTransactions = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) throw new Error("Your session has expired. Please sign in again.");
    const response = await fetch(apiUrl("transactions"), { headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.message || "Unable to load transactions.");
    return Array.isArray(data) ? data : Array.isArray(data.transactions) ? data.transactions : [];
  }, []);

  const loadTransactions = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setTransactions(await fetchTransactions());
    } catch (loadError) {
      setError(loadError.message || "Something went wrong while loading your transactions.");
    } finally {
      setIsLoading(false);
    }
  }, [fetchTransactions]);

  useEffect(() => {
    let active = true;
    fetchTransactions()
      .then(items => { if (active) setTransactions(items); })
      .catch(loadError => { if (active) setError(loadError.message || "Something went wrong while loading your transactions."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [fetchTransactions]);

  const summary = useMemo(() => {
    const thisMonth = transactions.filter(item => {
      const date = validDate(item.date);
      return date && date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    });
    const expenses = thisMonth.filter(item => item.type === "expense" && Number.isFinite(Number(item.amount)) && Number(item.amount) >= 0);
    const income = thisMonth.filter(item => item.type === "income" && Number.isFinite(Number(item.amount)) && Number(item.amount) >= 0);
    const totalExpenses = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
    const totalIncome = income.reduce((sum, item) => sum + Number(item.amount), 0);
    const byCategory = expenses.reduce((result, item) => {
      const category = item.category?.trim() || "Uncategorized";
      result.set(category, (result.get(category) || 0) + Number(item.amount));
      return result;
    }, new Map());
    const categories = [...byCategory.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
    return { count: thisMonth.length, totalExpenses, totalIncome, netCashFlow: totalIncome - totalExpenses, categories };
  }, [transactions, now]);

  const hasData = summary.count > 0;
  const topCategory = summary.categories[0];
  const recommendation = topCategory
    ? `Review your ${topCategory.name.toLowerCase()} transactions. This is your largest recorded expense category for ${periodLabel}.`
    : hasData
      ? "Keep recording expenses to see which categories make up the most of your monthly spending."
      : "Add a few transactions to get a useful monthly spending summary here.";

  return (
    <div className="insights-page">
      <header className="insights-header">
        <div>
          <p className="page-label">FINANCIAL INTELLIGENCE</p>
          <div className="insights-title-row"><h1>AI Insights</h1><span className="insights-ai-badge"><Sparkles size={12} aria-hidden="true" /> TRANSACTION BASED</span></div>
          <p className="page-subtitle">Understand your spending and make smarter financial decisions.</p>
        </div>
        <div className="insights-period" aria-label={`Reporting period: ${periodLabel}`}>{periodLabel}</div>
      </header>

      {isLoading ? (
        <div className="insights-state" role="status"><LoaderCircle size={20} className="insights-spinner" /> Loading your transaction insights...</div>
      ) : error ? (
        <div className="insights-state insights-error" role="alert"><CircleAlert size={20} /><span>{error}</span><button type="button" onClick={loadTransactions}><RefreshCw size={15} /> Try again</button></div>
      ) : (
        <>
          <section className="insights-overview" aria-label={`${periodLabel} overview`}>
            <article className="insights-metric-card"><span>Total income</span><ArrowUpRight size={18} aria-hidden="true" /><strong>{formatMoney(summary.totalIncome)}</strong><small>Recorded this month</small></article>
            <article className="insights-metric-card"><span>Total expenses</span><ArrowDownLeft size={18} aria-hidden="true" /><strong>{formatMoney(summary.totalExpenses)}</strong><small>Recorded this month</small></article>
            <article className={`insights-metric-card ${summary.netCashFlow < 0 ? "is-negative" : "is-positive"}`}><span>Net cash flow</span><WalletCards size={18} aria-hidden="true" /><strong>{formatMoney(summary.netCashFlow)}</strong><small>Income minus expenses</small></article>
            <article className="insights-metric-card"><span>Top spending category</span><Sparkles size={18} aria-hidden="true" /><strong className="insights-metric-category">{topCategory?.name || "Not available"}</strong><small>{topCategory ? formatMoney(topCategory.amount) : "No expense data yet"}</small></article>
          </section>

          <div className="insights-workspace-grid">
            <div className="insights-primary-column">
              {!hasData ? (
                <section className="insights-empty-state"><span className="insights-empty-icon"><WalletCards size={22} aria-hidden="true" /></span><h2>Your insights will show up here</h2><p>There are no transactions recorded for {periodLabel}. Add transactions to see spending totals and category patterns based on your own data.</p></section>
              ) : <>
              <section className="insights-feature-card">
                <div className="insights-feature-top"><span className="insights-feature-icon"><Lightbulb size={19} aria-hidden="true" /></span><span className="insights-data-label">BASED ON YOUR TRANSACTIONS</span></div>
                <h2>{topCategory ? `${topCategory.name} is your top expense category` : "No expenses recorded this month"}</h2>
                <p>{topCategory ? `You recorded ${formatMoney(topCategory.amount)} in ${topCategory.name.toLowerCase()} expenses during ${periodLabel}.` : `You have ${summary.count} transaction${summary.count === 1 ? "" : "s"} this month, but none are categorized as expenses.`}</p>
                {topCategory && <div className="insights-feature-amount"><strong>{formatMoney(topCategory.amount)}</strong><span>of {formatMoney(summary.totalExpenses)} total expenses</span></div>}
                {topCategory && <div className="insights-progress" role="img" aria-label={`${Math.round((topCategory.amount / summary.totalExpenses) * 100)} percent of expenses`}><span style={{ width: `${Math.max(3, Math.min(100, (topCategory.amount / summary.totalExpenses) * 100))}%` }} /></div>}
                <p className="insights-feature-note">This summary uses transactions available to your current plan. It does not include bank account balances.</p>
              </section>

              <section className="insights-categories-card">
                <div className="insights-section-heading"><div><p className="insights-card-eyebrow">SPENDING BREAKDOWN</p><h2>Top categories</h2></div><WalletCards size={18} aria-hidden="true" /></div>
                {summary.categories.length ? <ul className="insights-category-list">{summary.categories.slice(0, 4).map(item => <li key={item.name}><div className="insights-category-row"><span>{item.name}</span><strong>{formatMoney(item.amount)}</strong></div><div className="insights-category-track"><span style={{ width: `${Math.max(3, (item.amount / summary.totalExpenses) * 100)}%` }} /></div></li>)}</ul> : <p className="insights-no-expenses">No expense categories recorded this month.</p>}
              </section>
              </>}
            </div>

            <aside className="insights-assistant-column" aria-label="Financial assistant and recommendations">
                <section className="ask-fintrack-card" aria-labelledby="ask-fintrack-heading">
                  <div className="ask-fintrack-heading"><span className="ask-fintrack-icon"><Bot size={19} aria-hidden="true" /></span><div><p className="insights-card-eyebrow">PERSONAL FINANCE Q&amp;A</p><h2 id="ask-fintrack-heading">Ask FinTrack</h2></div><span className="ask-fintrack-status">Unavailable</span></div>
                  <p className="ask-fintrack-copy">Ask questions about your spending, income, or savings. AI replies are not connected yet.</p>
                  <div className="ask-fintrack-conversation" role="status">Your answers will appear here when FinTrack's AI service is available.</div>
                  <form className="ask-fintrack-form" onSubmit={event => event.preventDefault()}>
                    <label className="sr-only" htmlFor="ask-fintrack-input">Ask FinTrack a question</label>
                    <input id="ask-fintrack-input" type="text" disabled placeholder="Ask about spending, income, or savings..." />
                    <button type="submit" disabled aria-label="Send question"><Send size={17} aria-hidden="true" /></button>
                  </form>
                </section>

                <section className="insights-next-step">
                  <div className="insights-next-heading"><span className="insights-next-icon"><Lightbulb size={18} aria-hidden="true" /></span><div><p className="insights-card-eyebrow">RECOMMENDED NEXT STEPS</p><h2>Your next step</h2></div></div>
                  <p>{recommendation}</p>
                  {topCategory && <small>Top category this month: {formatMoney(topCategory.amount)}</small>}
                </section>
            </aside>
          </div>

        </>
      )}
    </div>
  );
}

export default Insights;
