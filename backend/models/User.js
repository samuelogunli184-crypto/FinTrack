const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      trim: true,
      default: "",
    },

    password: {
      type: String,
      required: true,
    },
    role: { type: String, enum: ["user", "admin", "analyst"], default: "user", index: true },
    accountStatus: { type: String, enum: ["active", "suspended"], default: "active", index: true },
    plan: { type: String, enum: ["Free", "Plus", "Pro"], default: "Free", index: true },
    lastActivityAt: { type: Date, default: null, index: true },

    preferences: {
      transactionNotifications: {
        type: Boolean,
        default: true,
      },
      weeklySummary: {
        type: Boolean,
        default: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ createdAt: -1 });

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 10);
});

module.exports = mongoose.model("User", userSchema);
