const test = require("node:test");
const assert = require("node:assert/strict");
const { getWeeklyTransactionRange } = require("../services/weeklyTransactionRange");

test("returns Monday-start ranges through the current day and equivalent previous-week cutoff", () => {
  const range = getWeeklyTransactionRange("2026-10-15");

  assert.equal(range.currentStart.toISOString(), "2026-10-12T00:00:00.000Z");
  assert.equal(
    range.currentEndExclusive.toISOString(),
    "2026-10-16T00:00:00.000Z"
  );
  assert.equal(range.previousStart.toISOString(), "2026-10-05T00:00:00.000Z");
  assert.equal(
    range.previousEndExclusive.toISOString(),
    "2026-10-09T00:00:00.000Z"
  );
  assert.equal(range.queryStart.toISOString(), range.previousStart.toISOString());
  assert.equal(
    range.queryEndExclusive.toISOString(),
    range.currentEndExclusive.toISOString()
  );
});

test("handles Monday and Sunday as inclusive calendar boundaries", () => {
  const monday = getWeeklyTransactionRange("2026-10-12");
  const sunday = getWeeklyTransactionRange("2026-10-18");

  assert.equal(monday.currentStart.toISOString(), "2026-10-12T00:00:00.000Z");
  assert.equal(monday.previousStart.toISOString(), "2026-10-05T00:00:00.000Z");
  assert.equal(
    monday.previousEndExclusive.toISOString(),
    "2026-10-06T00:00:00.000Z"
  );
  assert.equal(sunday.currentStart.toISOString(), "2026-10-12T00:00:00.000Z");
  assert.equal(
    sunday.currentEndExclusive.toISOString(),
    "2026-10-19T00:00:00.000Z"
  );
  assert.equal(sunday.previousStart.toISOString(), "2026-10-05T00:00:00.000Z");
  assert.equal(
    sunday.previousEndExclusive.toISOString(),
    "2026-10-12T00:00:00.000Z"
  );
});

test("rejects invalid and non-calendar dates", () => {
  assert.equal(getWeeklyTransactionRange("2026-02-30"), null);
  assert.equal(getWeeklyTransactionRange("2026-10"), null);
  assert.equal(getWeeklyTransactionRange(null), null);
});
