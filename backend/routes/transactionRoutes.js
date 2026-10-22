
const express = require("express");
const mongoose = require("mongoose");
const Transaction = require("../models/Transaction");
const authMiddleware = require("../middleware/authMiddleware");
const recordActivity = require("../services/activity");
const { getEntitlement, transactionQuery } = require("../services/subscriptionEntitlements");
const { getWeeklyTransactionRange } = require("../services/weeklyTransactionRange");

const router = express.Router();
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

// CREATE A MANUAL TRANSACTION
router.post("/", authMiddleware, async (req, res) => {
  try {
    const { type, amount, category, description, date } = req.body;

    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        message: "Type must be income or expense",
      });
    }

    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return res.status(400).json({
        message: "Amount must be a number greater than zero",
      });
    }

    if (
      category !== undefined &&
      (typeof category !== "string" || !category.trim())
    ) {
      return res.status(400).json({
        message: "Category must be a non-empty string",
      });
    }

    if (
      description !== undefined &&
      typeof description !== "string"
    ) {
      return res.status(400).json({
        message: "Description must be text",
      });
    }

    if (
      date !== undefined &&
      (typeof date !== "string" ||
        date.trim() === "" ||
        Number.isNaN(Date.parse(date)))
    ) {
      return res.status(400).json({
        message: "Please provide a valid date",
      });
    }

    const transaction = await Transaction.create({
      user: req.user.userId,
      type,
      amount,
      category: category?.trim() || "Uncategorized",
      categoryStatus: category?.trim() ? "confirmed" : "pending",
      description: description?.trim() || "",
      ...(date !== undefined && { date: new Date(date) }),
      source: "manual",
    });
    await recordActivity(req.user.userId, "transaction.created", "transactions");

    return res.status(201).json({
      message: "Transaction created successfully",
      transaction,
    });
  } catch (error) {
    console.error("Create transaction error:", error);

    return res.status(500).json({
      message: "Unable to create transaction",
    });
  }
});

// GET THE LOGGED-IN USER'S TRANSACTIONS
router.get("/", authMiddleware, async (req, res) => {
  try {
    const entitlement = await getEntitlement(req.user.userId);
    let query = Transaction.find(transactionQuery(entitlement, req.user.userId)).sort({ date: -1, createdAt: -1 });
    if (entitlement.limits.transactionLimit) query = query.limit(entitlement.limits.transactionLimit);
    const transactions = await query;

    return res.status(200).json({
      count: transactions.length,
      transactions,
    });
  } catch (error) {
    console.error("Fetch transactions error:", error);

    return res.status(500).json({
      message: "Unable to fetch transactions",
    });
  }
});

router.get("/weekly", authMiddleware, async (req, res) => {
  try {
    const { asOfDate } = req.query;
    const range = getWeeklyTransactionRange(asOfDate);
    if (!range) {
      return res.status(400).json({ message: "A valid as-of date is required." });
    }

    const today = new Date();
    const todayDay = Math.floor(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) /
        DAY_IN_MILLISECONDS
    );
    const requestedDay = Math.floor(
      Date.parse(`${asOfDate}T00:00:00.000Z`) / DAY_IN_MILLISECONDS
    );
    if (Math.abs(requestedDay - todayDay) > 1) {
      return res.status(400).json({
        message: "Weekly comparisons are only available for the current date.",
      });
    }

    const entitlement = await getEntitlement(req.user.userId);
    if (entitlement.plan === "Free") {
      const earliestAllowed = new Date(
        Date.now() - 60 * DAY_IN_MILLISECONDS
      );
      if (range.queryStart < earliestAllowed) {
        return res.status(403).json({
          message: "This weekly comparison is outside your transaction history access.",
        });
      }
    }

    const transactions = await Transaction.find({
      user: req.user.userId,
      date: {
        $gte: range.queryStart,
        $lt: range.queryEndExclusive,
      },
    })
      .select("date type amount")
      .sort({ date: 1 })
      .lean();

    return res.json({ asOfDate, transactions });
  } catch (error) {
    console.error("Weekly transaction fetch error:", error);
    return res.status(500).json({
      message: "Unable to fetch weekly transactions.",
    });
  }
});

// UPDATE A MANUAL TRANSACTION
router.put("/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid transaction ID",
      });
    }

    // Only allow the fields users are permitted to edit.
    const allowedFields = [
      "type",
      "amount",
      "category",
      "description",
      "date",
    ];

    const updates = {};
    const suppliedFields = Object.keys(req.body);

    if (suppliedFields.length === 0) {
      return res.status(400).json({
        message: "Provide at least one field to update",
      });
    }

    const unexpectedFields = suppliedFields.filter(
      (field) => !allowedFields.includes(field)
    );

    if (unexpectedFields.length > 0) {
      return res.status(400).json({
        message: "One or more fields cannot be updated",
      });
    }

    const { type, amount, category, description, date } = req.body;

    if (type !== undefined) {
      if (!["income", "expense"].includes(type)) {
        return res.status(400).json({
          message: "Type must be income or expense",
        });
      }

      updates.type = type;
    }

    if (amount !== undefined) {
      if (
        typeof amount !== "number" ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        return res.status(400).json({
          message: "Amount must be a number greater than zero",
        });
      }

      updates.amount = amount;
    }

    if (category !== undefined) {
      if (
        typeof category !== "string" ||
        !category.trim()
      ) {
        return res.status(400).json({
          message: "Category must be a non-empty string",
        });
      }

      updates.category = category.trim();
      updates.categoryStatus = "confirmed";
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          message: "Description must be text",
        });
      }

      if (description.length > 200) {
        return res.status(400).json({
          message: "Description cannot exceed 200 characters",
        });
      }

      updates.description = description.trim();
    }

    if (date !== undefined) {
      if (
        typeof date !== "string" ||
        date.trim() === "" ||
        Number.isNaN(Date.parse(date))
      ) {
        return res.status(400).json({
          message: "Please provide a valid date",
        });
      }

      updates.date = new Date(date);
    }

    // Match both ID and owner to prevent cross-user access.
    const transaction = await Transaction.findOne({
      _id: id,
      user: req.user.userId,
    });

    if (!transaction) {
      return res.status(404).json({
        message: "Transaction not found",
      });
    }

    // Bank-imported transaction amounts and dates should not be
    // manually changed; bank integration will handle sync rules.
    if (transaction.source === "bank") {
      return res.status(403).json({
        message:
          "Bank transactions cannot be edited through manual transaction editing",
      });
    }

    Object.assign(transaction, updates);

    await transaction.save();
    await recordActivity(req.user.userId, "transaction.updated", "transactions");

    return res.status(200).json({
      message: "Transaction updated successfully",
      transaction,
    });
  } catch (error) {
    console.error("Update transaction error:", error);

    return res.status(500).json({
      message: "Unable to update transaction",
    });
  }
});

// DELETE A TRANSACTION
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid transaction ID",
      });
    }

    // Only the owner can delete this transaction.
    const transaction = await Transaction.findOne({
      _id: id,
      user: req.user.userId,
    });

    if (!transaction) {
      return res.status(404).json({
        message: "Transaction not found",
      });
    }

    if (transaction.source === "bank") {
      return res.status(403).json({
        message:
          "Bank transactions cannot be deleted through manual transaction management",
      });
    }

    await transaction.deleteOne();
    await recordActivity(req.user.userId, "transaction.deleted", "transactions");

    return res.status(200).json({
      message: "Transaction deleted successfully",
      transactionId: id,
    });
  } catch (error) {
    console.error("Delete transaction error:", error);

    return res.status(500).json({
      message: "Unable to delete transaction",
    });
  }
});

module.exports = router;
