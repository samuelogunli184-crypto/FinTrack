import assert from "node:assert/strict";
import test from "node:test";
import { getCashFlowData, getCashFlowRangeOptions } from "./cashFlowData.js";

const now = new Date(2026, 9, 15, 12);
const transaction = (date, type, amount) => ({ date, type, amount });

test("groups the selected days and totals only transactions within the range", () => {
  const result = getCashFlowData({
    now,
    interval: "days",
    range: "last7days",
    transactions: [
      transaction("2026-10-08", "income", 999),
      transaction("2026-10-09", "income", 1500),
      transaction("2026-10-13", "expense", 500),
      transaction("2026-10-15", "income", 250),
    ],
  });

  assert.equal(result.points.length, 7);
  assert.equal(result.income, 1750);
  assert.equal(result.expenses, 500);
  assert.equal(result.points[0].label, "Fri 9");
  assert.equal(result.rangeLabel, "Oct 9 – Oct 15, 2026");
});

test("uses Monday-to-Sunday boundaries for week views", () => {
  const result = getCashFlowData({
    now,
    interval: "weeks",
    range: "thisWeek",
    transactions: [
      transaction("2026-10-11", "income", 1000),
      transaction("2026-10-12", "income", 2000),
      transaction("2026-10-15", "expense", 400),
      transaction("2026-10-18", "expense", 500),
    ],
  });

  assert.equal(result.points.length, 4);
  assert.equal(result.income, 2000);
  assert.equal(result.expenses, 400);
  assert.equal(result.points[0].label, "Mon 12");
  assert.equal(result.points[3].label, "Thu 15");
});

test("aggregates long week views by calendar week", () => {
  const result = getCashFlowData({
    now,
    interval: "weeks",
    range: "last6weeks",
    transactions: [
      transaction("2026-09-07", "income", 100),
      transaction("2026-10-12", "expense", 250),
    ],
  });

  assert.equal(result.points.length, 6);
  assert.equal(result.income, 100);
  assert.equal(result.expenses, 250);
});

test("groups longer month views by month and a selected month by calendar week", () => {
  const history = [
    transaction("2026-08-01", "income", 1000),
    transaction("2026-10-13", "expense", 750),
  ];
  const months = getCashFlowData({
    now,
    interval: "months",
    range: "last6months",
    transactions: history,
  });
  const selectedMonth = getCashFlowData({
    now,
    interval: "months",
    range: "chooseMonth",
    selectedMonth: "2026-10",
    transactions: history,
  });

  assert.equal(months.points.length, 6);
  assert.equal(months.income, 1000);
  assert.equal(months.expenses, 750);
  assert.equal(selectedMonth.points.length, 3);
  assert.equal(selectedMonth.income, 0);
  assert.equal(selectedMonth.expenses, 750);
  assert.equal(selectedMonth.points[0].label, "Oct 1");
});

test("groups year views by month or year as appropriate", () => {
  const transactions = [
    transaction("2022-06-15", "income", 100),
    transaction("2025-01-10", "expense", 200),
    transaction("2026-10-01", "income", 300),
  ];
  const year = getCashFlowData({
    now,
    interval: "years",
    range: "last5years",
    transactions,
  });
  const selectedYear = getCashFlowData({
    now,
    interval: "years",
    range: "chooseYear",
    selectedYear: 2025,
    transactions,
  });

  assert.equal(year.points.length, 5);
  assert.equal(year.income, 400);
  assert.equal(year.expenses, 200);
  assert.equal(selectedYear.points.length, 12);
  assert.equal(selectedYear.income, 0);
  assert.equal(selectedYear.expenses, 200);
});

test("generates a rounded scale with headroom for small and large values", () => {
  for (const amount of [0.05, 1, 1000, 1250000]) {
    const result = getCashFlowData({
      now,
      interval: "days",
      range: "today",
      transactions: [transaction("2026-10-15", "income", amount)],
    });
    const values = result.ticks.map((tick) => tick.value);

    assert.equal(values.length, 5);
    assert.ok(result.axisMaximum > amount);
    for (let index = 1; index < values.length - 1; index += 1) {
      assert.ok(Math.abs((values[index + 1] - values[index]) - values[1]) < 1e-10);
    }
    assert.equal(result.hasActivity, true);
  }
});

test("returns a zero-baseline scale and no activity for empty periods", () => {
  const result = getCashFlowData({ now, interval: "days", range: "today" });

  assert.equal(result.income, 0);
  assert.equal(result.expenses, 0);
  assert.equal(result.hasActivity, false);
  assert.equal(result.ticks[0].label, "₦0");
  assert.ok(result.axisMaximum > 0);
});

test("ignores invalid records and exposes the four supported intervals", () => {
  const result = getCashFlowData({
    now,
    interval: "days",
    range: "today",
    transactions: [
      transaction("not-a-date", "income", 500),
      transaction("2026-10-15", "transfer", 500),
      transaction("2026-10-15", "expense", -2),
      transaction("2026-10-15", "income", 50),
    ],
  });

  assert.equal(result.income, 50);
  assert.equal(result.expenses, 0);
  assert.deepEqual(
    getCashFlowRangeOptions("months").map(({ value }) => value),
    ["thisMonth", "last6months", "last12months", "chooseMonth"]
  );
});
