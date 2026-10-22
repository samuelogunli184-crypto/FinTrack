import { useEffect, useRef, useState } from "react";
import { FiArrowDownRight, FiArrowUpRight } from "react-icons/fi";
import {
  CASH_FLOW_INTERVALS,
  getCashFlowData,
  getCashFlowRangeOptions,
} from "./cashFlowData";

const formatNaira = (amount) =>
  `₦${amount.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;

function CashFlow({ transactions = [] }) {
  const [now] = useState(() => new Date());
  const chartScrollRef = useRef(null);
  const [interval, setInterval] = useState("months");
  const [range, setRange] = useState("last6months");
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const current = new Date();
    return `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`;
  });
  const [selectedYear, setSelectedYear] = useState(() =>
    String(new Date().getFullYear())
  );

  const rangeOptions = getCashFlowRangeOptions(interval);
  const selectedRange = rangeOptions.some((option) => option.value === range)
    ? range
    : rangeOptions[0].value;
  const chartData = getCashFlowData({
    transactions,
    interval,
    range: selectedRange,
    selectedMonth,
    selectedYear: Number(selectedYear),
    now,
  });
  const isMonthPicker = selectedRange === "chooseMonth";
  const isYearPicker = selectedRange === "chooseYear";
  const chartWidth = Math.max(100, chartData.points.length * 44);

  useEffect(() => {
    const scrollElement = chartScrollRef.current;
    if (scrollElement) scrollElement.scrollLeft = scrollElement.scrollWidth;
  }, [interval, selectedRange, selectedMonth, selectedYear, chartData.points.length]);

  const handleIntervalChange = (event) => {
    const nextInterval = event.target.value;
    setInterval(nextInterval);
    setRange(getCashFlowRangeOptions(nextInterval)[0].value);
  };

  const handleRangeChange = (event) => {
    setRange(event.target.value);
    if (event.target.value === "chooseMonth") {
      setInterval("months");
    } else if (event.target.value === "chooseYear") {
      setInterval("years");
    }
  };

  return (
    <section className="dashboard-panel cashflow-panel">
      <div className="panel-header cashflow-header">
        <div className="cashflow-heading">
          <p className="panel-label">CASH FLOW</p>
          <h2>Income vs Expenses</h2>
        </div>

        <div className="cashflow-controls">
          <label className="cashflow-control">
            <span className="visually-hidden">Group cash flow by</span>
            <select
              aria-label="Group cash flow by"
              value={interval}
              onChange={handleIntervalChange}
            >
              {CASH_FLOW_INTERVALS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="cashflow-control cashflow-range-control">
            <span className="visually-hidden">Cash flow date range</span>
            <select
              aria-label="Cash flow date range"
              value={selectedRange}
              onChange={handleRangeChange}
            >
              {rangeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {isMonthPicker && (
            <input
              aria-label="Choose month"
              className="cashflow-date-input"
              max={`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`}
              type="month"
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
            />
          )}
          {isYearPicker && (
            <input
              aria-label="Choose year"
              className="cashflow-date-input cashflow-year-input"
              max={now.getFullYear()}
              min="1900"
              type="number"
              value={selectedYear}
              onChange={(event) => setSelectedYear(event.target.value)}
            />
          )}
        </div>
      </div>

      <p className="cashflow-range-caption">
        {chartData.rangeLabel}
      </p>

      <div className="cashflow-summary">
        <div className="cashflow-stat income-stat">
          <span className="stat-dot income-dot" aria-hidden="true"></span>
          <div>
            <small>Income</small>
            <strong>{formatNaira(chartData.income)}</strong>
          </div>
          <FiArrowUpRight aria-hidden="true" />
        </div>
        <div className="cashflow-stat expense-stat">
          <span className="stat-dot expense-dot" aria-hidden="true"></span>
          <div>
            <small>Expenses</small>
            <strong>{formatNaira(chartData.expenses)}</strong>
          </div>
          <FiArrowDownRight aria-hidden="true" />
        </div>
      </div>

      <div
        className="chart"
        role="img"
        aria-label={`Income and expenses from ${chartData.rangeLabel}. Income ${formatNaira(chartData.income)}, expenses ${formatNaira(chartData.expenses)}.`}
      >
        <div className="chart-y-axis" aria-hidden="true">
          {chartData.ticks
            .slice()
            .reverse()
            .map((tick) => (
              <span key={tick.value}>{tick.label}</span>
            ))}
        </div>

        <div className="chart-scroll" ref={chartScrollRef}>
          <div
            className="chart-area"
            style={{ minWidth: `${chartWidth}px` }}
          >
            <div className="chart-lines" aria-hidden="true">
              {chartData.ticks.map((tick) => (
                <span key={tick.value}></span>
              ))}
            </div>
            <div className="bars">
              {chartData.points.map((point) => (
                <div className="bar-group" key={point.key}>
                  <div className="bars-wrapper">
                    <div
                      className="income-bar"
                      style={{
                        height: `${(point.income / chartData.axisMaximum) * 100}%`,
                      }}
                      title={`${point.fullLabel} - Income: ${formatNaira(point.income)}`}
                    ></div>
                    <div
                      className="expense-bar"
                      style={{
                        height: `${(point.expense / chartData.axisMaximum) * 100}%`,
                      }}
                      title={`${point.fullLabel} - Expenses: ${formatNaira(point.expense)}`}
                    ></div>
                  </div>
                  <span title={point.fullLabel}>{point.label}</span>
                </div>
              ))}
            </div>
            {chartData.hasActivity ? null : (
              <p className="chart-empty-state">No activity in this period</p>
            )}
          </div>
        </div>
      </div>

      <div className="cashflow-legend" aria-hidden="true">
        <span><i className="income-dot"></i>Income</span>
        <span><i className="expense-dot"></i>Expenses</span>
      </div>
    </section>
  );
}

export default CashFlow;
