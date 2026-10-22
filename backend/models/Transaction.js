const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    type: {
      type: String,
      enum: ["income", "expense"],
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: [0.01, "Amount must be greater than zero"],
    },

    category: {
      type: String,
      required: true,
      trim: true,
      default: "Uncategorized",
    },

    categoryStatus: {
      type: String,
      enum: ["pending", "confirmed"],
      default: "pending",
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    date: {
      type: Date,
      required: true,
      default: Date.now,
    },

    source: {
      type: String,
      enum: ["manual", "bank"],
      default: "manual",
      required: true,
    },

    bankAccountId: {
      type: String,
      default: null,
    },

    providerTransactionId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate imported transactions for the same user,
// bank account, and provider transaction ID.
transactionSchema.index(
  { user: 1, bankAccountId: 1, providerTransactionId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      source: "bank",
      bankAccountId: { $type: "string" },
      providerTransactionId: { $type: "string" },
    },
  }
);

module.exports = mongoose.model("Transaction", transactionSchema);