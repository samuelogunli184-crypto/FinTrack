import assert from "node:assert/strict";
import test from "node:test";
import { getWeeklyPerformance } from "./weeklyPerformance.js";

const makeTransaction = (date, type, amount) => ({
  date: new Date(date),
  type,
  amount,
});

test("compares Monday through the current calendar day with matching days last week", () => {
  const now = new Date(2025, 5, 4, 12);
  const transactions = [
    makeTransaction(new Date(2025, 4, 26, 0), "income", 80),
    makeTransaction(new Date(2025, 4, 28, 23, 59), "income", 20),
    makeTransaction(new Date(2025, 4, 29, 0), "income", 500),
    makeTransaction(new Date(2025, 5, 2, 0), "income", 60),
    makeTransaction(new Date(2025, 5, 4, 23, 59), "income", 60),
    makeTransaction(new Date(2025, 5, 5, 0), "income", 500),
  ];

  assert.equal(getWeeklyPerformance(transactions, now).income.percentage, 20);
});

test("matches the supplied October transaction history to equivalent elapsed periods", () => {
  const now = new Date(2026, 9, 15, 12);
  const result = getWeeklyPerformance(
    [
      { date: "2026-10-13T00:00:00.000Z", type: "expense", amount: 5000 },
      { date: "2026-10-08T00:00:00.000Z", type: "expense", amount: 2500 },
      { date: "2026-10-07T00:00:00.000Z", type: "income", amount: 20000 },
      { date: "2026-10-04T00:00:00.000Z", type: "income", amount: 5000 },
    ],
    now
  );

  assert.equal(result.income.percentage, -100);
  assert.equal(result.income.direction, "down");
  assert.equal(result.income.tone, "negative");
  assert.equal(result.expenses.percentage, 100);
  assert.equal(result.expenses.direction, "up");
  assert.equal(result.expenses.tone, "negative");
  assert.ok(Math.abs(result.cashflow.percentage - (-128.5714285714)) < 1e-9);
  assert.equal(result.cashflow.direction, "down");
  assert.equal(result.cashflow.tone, "negative");
  assert.equal(result.balance.message, "No previous data");
});

test("includes a date-only transaction on the first calendar day of the week", () => {
  const result = getWeeklyPerformance(
    [
      { date: "2026-10-05", type: "income", amount: 100 },
      { date: "2026-10-12", type: "income", amount: 200 },
    ],
    new Date(2026, 9, 14, 12)
  );

  assert.equal(result.income.percentage, 100);
});

test("shows no activity when both complete comparison periods are empty", () => {
  const result = getWeeklyPerformance([], new Date(2025, 5, 4, 12));

  assert.equal(result.income.message, "No activity");
  assert.equal(result.expenses.message, "No activity");
  assert.equal(result.cashflow.message, "No activity");
});

test("keeps total balance comparison unavailable without changing its calculation", () => {
  const now = new Date(2025, 5, 4, 12);
  const result = getWeeklyPerformance(
    [makeTransaction(new Date(2025, 5, 3), "income", 100)],
    now
  );

  assert.equal(result.balance.message, "No previous data");
  assert.equal(result.income.message, "New activity");
  assert.equal(result.expenses.message, "No activity");
  assert.equal(result.cashflow.message, "New activity");
});

test("shows new activity when valid history exists but prior-period category activity is zero", () => {
  const now = new Date(2025, 5, 4, 12);
  const result = getWeeklyPerformance(
    [
      makeTransaction(new Date(2025, 4, 20), "income", 100),
      makeTransaction(new Date(2025, 5, 3), "expense", 100),
    ],
    now
  );

  assert.equal(result.expenses.message, "New activity");
  assert.equal(result.expenses.tone, "negative");
});

test("reports new activity instead of dividing by a zero previous value", () => {
  const result = getWeeklyPerformance(
    [
      makeTransaction(new Date(2025, 4, 20), "income", 100),
      makeTransaction(new Date(2025, 5, 17), "income", 100),
    ],
    new Date(2025, 5, 18, 12)
  );

  assert.equal(result.income.message, "New activity");
  assert.equal(result.income.tone, "positive");
});

test("compares the actual Thursday current period with the matching elapsed days last week", () => {
  const result = getWeeklyPerformance(
    [
      { date: "2026-10-05", type: "income", amount: 70000 },
      { date: "2026-10-08T00:00:00.000Z", type: "expense", amount: 2500 },
      { date: "2026-10-12", type: "income", amount: 70000 },
      { date: "2026-10-15T00:00:00.000Z", type: "income", amount: 70000 },
      { date: "2026-10-15", type: "expense", amount: 5000 },
      { date: "2026-10-16", type: "income", amount: 900000 },
      { date: "2026-10-09", type: "expense", amount: 900000 },
    ],
    new Date(2026, 9, 15, 12)
  );

  assert.equal(result.income.percentage, 100);
  assert.equal(result.expenses.percentage, 100);
  assert.equal(result.expenses.tone, "negative");
  assert.equal(result.cashflow.percentage, 100);
  assert.equal(result.cashflow.tone, "positive");
  assert.equal(result.balance.message, "No previous data");
});

test("includes Monday and Sunday boundaries in their respective calendar weeks", () => {
  const result = getWeeklyPerformance(
    [
      { date: "2025-06-02", type: "income", amount: 100 },
      { date: "2025-06-08", type: "income", amount: 100 },
      { date: "2025-06-09", type: "income", amount: 300 },
      { date: "2025-06-15", type: "income", amount: 300 },
    ],
    new Date(2025, 5, 15, 12)
  );

  assert.equal(result.income.percentage, 200);
});

test("uses the actual transaction date rather than createdAt and rejects records without one", () => {
  const result = getWeeklyPerformance(
    [
      {
        date: "2025-06-02T12:00:00.000Z",
        createdAt: "2025-06-10T12:00:00.000Z",
        type: "income",
        amount: 100,
      },
      {
        createdAt: "2025-06-09T12:00:00.000Z",
        type: "income",
        amount: 200,
      },
    ],
    new Date(2025, 5, 11, 12)
  );

  assert.equal(result.income.message, "Invalid transaction data");
  const datedResult = getWeeklyPerformance(
    [
      {
        date: "2025-06-02",
        createdAt: "2025-06-10T12:00:00.000Z",
        type: "income",
        amount: 100,
      },
      {
        date: "2025-06-09",
        createdAt: "2025-05-20T12:00:00.000Z",
        type: "income",
        amount: 200,
      },
    ],
    new Date(2025, 5, 11, 12)
  );
  assert.equal(datedResult.income.percentage, 100);
});

test("counts a transaction entered today in last week's totals when its transaction date is last week", () => {
  const result = getWeeklyPerformance(
    [
      {
        date: "2026-10-08T00:00:00.000Z",
        createdAt: "2026-10-15T12:00:00.000Z",
        type: "income",
        amount: 500,
      },
      {
        date: "2026-10-15T00:00:00.000Z",
        createdAt: "2026-10-15T12:00:00.000Z",
        type: "income",
        amount: 1000,
      },
    ],
    new Date(2026, 9, 15, 12)
  );

  assert.equal(result.income.percentage, 100);
  assert.equal(result.income.direction, "up");
});

test("preserves serialized calendar days and local calendar days for Date values", () => {
  const previousDate = new Date(2025, 5, 2, 12).toISOString();
  const result = getWeeklyPerformance(
    [
      { date: previousDate, type: "income", amount: 100 },
      {
        date: new Date("2025-06-02T00:00:00.000Z"),
        type: "income",
        amount: 50,
      },
      { date: "2025-06-09", type: "income", amount: 300 },
    ],
    new Date(2025, 5, 11, 12)
  );

  if (new Date("2025-06-02T00:00:00.000Z").getDay() === 1) {
    assert.equal(result.income.percentage, 100);
  } else {
    assert.equal(result.income.percentage, 200);
  }
});

test("shows a neutral no-activity state when both comparable weeks have zero activity", () => {
  const result = getWeeklyPerformance(
    [{ date: "2025-05-20", type: "income", amount: 100 }],
    new Date(2025, 5, 4, 12)
  );

  assert.equal(result.income.message, "No activity");
  assert.equal(result.income.tone, "neutral");
  assert.equal(result.expenses.message, "No activity");
  assert.equal(result.cashflow.message, "No activity");
});

test("compares net cash flow after income and expense totals offset", () => {
  const result = getWeeklyPerformance(
    [
      { date: "2025-05-26", type: "income", amount: 100 },
      { date: "2025-05-26", type: "expense", amount: 50 },
      { date: "2025-06-02", type: "income", amount: 150 },
      { date: "2025-06-02", type: "expense", amount: 100 },
    ],
    new Date(2025, 5, 4, 12)
  );

  assert.equal(result.income.percentage, 50);
  assert.equal(result.expenses.percentage, 100);
  assert.equal(result.cashflow.percentage, 0);
  assert.equal(result.cashflow.direction, "neutral");
});

test("marks a new deficit as unfavorable when cash flow moves from zero", () => {
  const result = getWeeklyPerformance(
    [
      { date: "2025-05-20", type: "income", amount: 100 },
      { date: "2025-06-02", type: "expense", amount: 100 },
    ],
    new Date(2025, 5, 4, 12)
  );

  assert.equal(result.cashflow.message, "New activity");
  assert.equal(result.cashflow.tone, "negative");
});

test("handles equal and zero-current values without invalid percentages", () => {
  const now = new Date(2025, 5, 4, 12);
  const result = getWeeklyPerformance(
    [
      makeTransaction(new Date(2025, 4, 26, 10), "income", 50),
      makeTransaction(new Date(2025, 5, 2, 10), "income", 50),
      makeTransaction(new Date(2025, 4, 27, 10), "expense", 75),
    ],
    now
  );

  assert.equal(result.income.percentage, 0);
  assert.equal(result.income.direction, "neutral");
  assert.equal(result.expenses.percentage, -100);
  assert.equal(result.expenses.direction, "down");
  assert.equal(result.expenses.tone, "positive");
});

test("colors expense changes by financial impact and cash flow by improvement", () => {
  const now = new Date(2025, 5, 4, 12);
  const result = getWeeklyPerformance(
    [
      makeTransaction(new Date(2025, 4, 26, 10), "income", 100),
      makeTransaction(new Date(2025, 4, 26, 11), "expense", 200),
      makeTransaction(new Date(2025, 5, 2, 10), "income", 150),
      makeTransaction(new Date(2025, 5, 2, 11), "expense", 100),
    ],
    now
  );

  assert.equal(result.expenses.direction, "down");
  assert.equal(result.expenses.tone, "positive");
  assert.equal(result.cashflow.percentage, 150);
  assert.equal(result.cashflow.direction, "up");
  assert.equal(result.cashflow.tone, "positive");
});

test("handles movement from surplus to deficit and deficit toward surplus", () => {
  const now = new Date(2025, 5, 4, 12);
  const transactions = [
    makeTransaction(new Date(2025, 4, 26, 10), "income", 200),
    makeTransaction(new Date(2025, 4, 26, 11), "expense", 100),
    makeTransaction(new Date(2025, 5, 2, 10), "income", 50),
    makeTransaction(new Date(2025, 5, 2, 11), "expense", 100),
  ];
  const toDeficit = getWeeklyPerformance(transactions, now).cashflow;
  const towardSurplus = getWeeklyPerformance(
    [
      makeTransaction(new Date(2025, 4, 26, 10), "income", 50),
      makeTransaction(new Date(2025, 4, 26, 11), "expense", 150),
      makeTransaction(new Date(2025, 5, 2, 10), "income", 150),
      makeTransaction(new Date(2025, 5, 2, 11), "expense", 100),
    ],
    now
  ).cashflow;

  assert.equal(toDeficit.percentage, -150);
  assert.equal(toDeficit.tone, "negative");
  assert.equal(towardSurplus.percentage, 150);
  assert.equal(towardSurplus.tone, "positive");
});

test("invalid dates and amounts make the comparison unavailable instead of being ignored", () => {
  const now = new Date(2025, 5, 4, 12);
  const result = getWeeklyPerformance(
    [
      makeTransaction(new Date(2025, 4, 26, 10), "income", Infinity),
      makeTransaction("invalid", "income", 100),
      makeTransaction(new Date(2025, 5, 2, 10), "income", 100),
    ],
    now
  );

  assert.equal(result.income.message, "Invalid transaction data");
  assert.equal(result.expenses.message, "Invalid transaction data");
  assert.equal(result.cashflow.message, "Invalid transaction data");
  assert.ok(
    Object.values(result).every(
      (change) =>
        change.message ||
        (Number.isFinite(change.percentage) &&
          !Number.isNaN(change.percentage))
    )
  );
});

test("preserves an ISO UTC-midnight transaction's serialized calendar day", () => {
  const timestamp = "2025-06-02T00:00:00.000Z";
  const result = getWeeklyPerformance(
    [
      { date: timestamp, type: "income", amount: 100 },
      { date: "2025-06-09", type: "income", amount: 200 },
    ],
    new Date(2025, 5, 11, 12)
  );
  assert.equal(result.income.percentage, 100);
  assert.equal(result.income.direction, "up");
});

test("keeps the API transaction calendar day for ISO timestamps with offsets", () => {
  const result = getWeeklyPerformance(
    [
      { date: "2025-05-26", type: "income", amount: 100 },
      {
        date: "2025-06-02T00:30:00+14:00",
        type: "income",
        amount: 300,
      },
    ],
    new Date(2025, 5, 4, 12)
  );

  assert.equal(result.income.percentage, 200);
  assert.equal(result.income.direction, "up");
});

test("updates comparison results when the supplied transaction collection changes", () => {
  const now = new Date(2025, 5, 4, 12);
  const previousTransactions = [
    { date: "2025-05-26", type: "income", amount: 100 },
  ];
  const refreshedTransactions = [
    ...previousTransactions,
    { date: "2025-06-02", type: "income", amount: 200 },
  ];

  assert.equal(
    getWeeklyPerformance(previousTransactions, now).income.percentage,
    -100
  );
  assert.equal(
    getWeeklyPerformance(refreshedTransactions, now).income.percentage,
    100
  );
});

test("keeps both zero periods neutral for the complete weekly query", () => {
  const now = new Date(2025, 5, 4, 12);
  const emptyWeekHistory = [{ date: "2025-05-20", type: "income", amount: 100 }];
  const result = getWeeklyPerformance(emptyWeekHistory, now);

  assert.equal(result.income.message, "No activity");
  assert.equal(result.expenses.message, "No activity");
});

test("distinguishes loading and failed transaction loads from valid zero activity", () => {
  const now = new Date(2025, 5, 4, 12);

  assert.equal(
    getWeeklyPerformance([], now, { status: "loading" }).income.message,
    "Loading data"
  );
  assert.equal(
    getWeeklyPerformance([], now, { status: "loading" }).balance.message,
    "No previous data"
  );
  assert.equal(
    getWeeklyPerformance([], now, { status: "error" }).income.message,
    "Unable to load data"
  );
  assert.equal(getWeeklyPerformance([], now).income.message, "No activity");
});
