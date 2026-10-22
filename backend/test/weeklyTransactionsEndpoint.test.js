const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const Transaction = require("../models/Transaction");
const UserSubscription = require("../models/UserSubscription");
const router = require("../routes/transactionRoutes");
const { getWeeklyTransactionRange } = require("../services/weeklyTransactionRange");

process.env.JWT_SECRET = "weekly-transactions-test-secret";
const userId = "507f1f77bcf86cd799439033";
const token = jwt.sign({ userId }, process.env.JWT_SECRET);

async function withServer(run) {
  const app = express();
  app.use(express.json());
  app.use("/api/transactions", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}/api/transactions`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function transactionQueryChain(value) {
  return {
    select(selection) {
      assert.equal(selection, "date type amount");
      return this;
    },
    sort(sort) {
      assert.deepEqual(sort, { date: 1 });
      return this;
    },
    lean: async () => value,
  };
}

test("queries all matching transaction dates beyond the frontend Plus list cap", async () => {
  const originalFind = Transaction.find;
  const originalSubscriptionFind = UserSubscription.findOne;
  const asOfDate = new Date().toISOString().slice(0, 10);
  const range = getWeeklyTransactionRange(asOfDate);
  const transactions = Array.from({ length: 1005 }, (_, index) => ({
    date: new Date(
      (index < 500 ? range.previousEndExclusive : range.currentEndExclusive) -
        60 * 60 * 1000
    ),
    type: "income",
    amount: 1,
  }));
  let capturedQuery;
  UserSubscription.findOne = () => ({
    lean: async () => ({
      plan: "Plus",
      currentPeriodEnd: new Date(Date.now() + 86400000),
    }),
  });
  Transaction.find = (query) => {
    capturedQuery = query;
    return transactionQueryChain(transactions);
  };

  try {
    await withServer(async (base) => {
      const response = await fetch(
        `${base}/weekly?asOfDate=${asOfDate}`,
        { headers: { authorization: `Bearer ${token}` } }
      );
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.equal(data.transactions.length, 1005);
      assert.equal(capturedQuery.user, userId);
      assert.equal(
        capturedQuery.date.$gte.toISOString(),
        range.queryStart.toISOString()
      );
      assert.equal(
        capturedQuery.date.$lt.toISOString(),
        range.queryEndExclusive.toISOString()
      );
    });
  } finally {
    Transaction.find = originalFind;
    UserSubscription.findOne = originalSubscriptionFind;
  }
});

test("uses the limited current-week date range for Free plan users", async () => {
  const originalFind = Transaction.find;
  const originalSubscriptionFind = UserSubscription.findOne;
  const asOfDate = new Date().toISOString().slice(0, 10);
  const range = getWeeklyTransactionRange(asOfDate);
  let capturedQuery;
  UserSubscription.findOne = () => ({ lean: async () => null });
  Transaction.find = (query) => {
    capturedQuery = query;
    return transactionQueryChain([]);
  };

  try {
    await withServer(async (base) => {
      const response = await fetch(
        `${base}/weekly?asOfDate=${asOfDate}`,
        { headers: { authorization: `Bearer ${token}` } }
      );
      assert.equal(response.status, 200);
      assert.equal(
        capturedQuery.date.$gte.toISOString(),
        range.queryStart.toISOString()
      );
      assert.equal(
        capturedQuery.date.$lt.toISOString(),
        range.queryEndExclusive.toISOString()
      );
    });
  } finally {
    Transaction.find = originalFind;
    UserSubscription.findOne = originalSubscriptionFind;
  }
});

test("rejects requests for non-current comparison dates", async () => {
  await withServer(async (base) => {
    const response = await fetch(
      `${base}/weekly?asOfDate=2020-01-02`,
      { headers: { authorization: `Bearer ${token}` } }
    );
    assert.equal(response.status, 400);
  });
});

test("does not expose the removed balance-comparison endpoint", async () => {
  await withServer(async (base) => {
    const response = await fetch(
      `${base}/balance-comparison?asOfDate=${new Date().toISOString().slice(0, 10)}`,
      { headers: { authorization: `Bearer ${token}` } }
    );
    assert.equal(response.status, 404);
  });
});
