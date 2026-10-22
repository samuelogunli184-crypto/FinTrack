const express = require("express");
const User = require("../models/User");
const bcrypt = require("bcrypt");

const crypto = require("crypto");
const PasswordResetCode = require("../models/PasswordResetCode");
const { sendPasswordResetCode } = require("../services/emailService");

const jwt = require("jsonwebtoken");
const authMiddleware = require("../middleware/authMiddleware");
const Transaction = require("../models/Transaction");
const recordActivity = require("../services/activity");
const ActivityEvent = require("../models/ActivityEvent");
const { ID_PATTERN, recordSiteEvent } = require("../services/siteAnalytics");

const router = express.Router();
const hasValidNewPassword = (password) =>
  typeof password === "string" && password.length >= 8 && /[^A-Za-z0-9]/.test(password);

// SIGNUP
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!hasValidNewPassword(password) || password.length > 200) {
      return res.status(400).json({
        message: "Password must be at least 8 characters and include at least one special character.",
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        message: "User with this email already exists",
      });
    }

    const user = await User.create({
      name,
      email,
      password,
      role: "user",
      plan: "Free",
    });
    await recordActivity(user._id, "user.registered", "registration");
    if (ID_PATTERN.test(req.body?.visitorId || "") && ID_PATTERN.test(req.body?.sessionId || "")) {
      await recordSiteEvent({ eventId: `signup-completed-${crypto.randomUUID()}`, event: "signup_completed", path: "/auth", visitorId: req.body.visitorId, sessionId: req.body.sessionId, source: req.body.source || req.get("referer") || "", userAgent: req.get("user-agent") || "" });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      message: "Account created successfully",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        plan: user.plan,
      },
    });

  } catch (error) {
    console.log("Signup error:", error);

    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      await ActivityEvent.create({ user: user._id, event: "auth.login", feature: "authentication", outcome: "failure" });
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    if (user.accountStatus === "suspended") return res.status(403).json({ message: "This account is unavailable." });
    await recordActivity(user._id, "auth.login", "authentication");
    if (ID_PATTERN.test(req.body?.visitorId || "") && ID_PATTERN.test(req.body?.sessionId || "")) {
      await recordSiteEvent({ eventId: `login-completed-${crypto.randomUUID()}`, event: "login_completed", path: "/auth", visitorId: req.body.visitorId, sessionId: req.body.sessionId, source: req.body.source || req.get("referer") || "", userAgent: req.get("user-agent") || "" });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        plan: user.plan,
      },
    });
  } catch (error) {
    console.log("Login error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
});

// PROTECTED ROUTE
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.json({
      message: "Protected route accessed successfully",
      user,
    });
  } catch (error) {
    console.log("Protected route error:", error);

    res.status(500).json({
      message: "Server error",
    });
  }
});

// Update profile
router.put("/profile", authMiddleware, async (req, res) => {
  try {
    const { name, email, phone } = req.body;

    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({
        message: "Name and email are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: req.user.userId },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "That email address is already in use.",
      });
    }

    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ message: "Account not found." });
    }

    user.name = name.trim();
    user.email = normalizedEmail;
    user.phone = typeof phone === "string" ? phone.trim() : "";

    await user.save();

    res.json({
      message: "Profile updated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        preferences: user.preferences,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ message: "Unable to update your profile." });
  }
});

// Save notification preferences
router.put("/preferences", authMiddleware, async (req, res) => {
  try {
    const {
      transactionNotifications,
      weeklySummary,
    } = req.body;

    if (
      typeof transactionNotifications !== "boolean" ||
      typeof weeklySummary !== "boolean"
    ) {
      return res.status(400).json({
        message: "Valid notification preferences are required.",
      });
    }

    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ message: "Account not found." });
    }

    user.preferences = {
      transactionNotifications,
      weeklySummary,
    };

    await user.save();

    res.json({
      message: "Preferences saved.",
      preferences: user.preferences,
    });
  } catch (error) {
    console.error("Preferences update error:", error);
    res.status(500).json({ message: "Unable to save preferences." });
  }
});

// Change password
router.put("/change-password", authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (typeof currentPassword !== "string" || !currentPassword || currentPassword.length > 200 || typeof newPassword !== "string") {
      return res.status(400).json({
        message: "Enter your current and new passwords.",
      });
    }

    if (newPassword.length > 200 || !hasValidNewPassword(newPassword)) {
      return res.status(400).json({
        message: "Your new password must be at least 8 characters and include at least one special character.",
      });
    }

    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ message: "Account not found." });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!passwordMatches) {
      return res.status(400).json({
        message: "Your current password is incorrect.",
      });
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: "Password changed successfully." });
  } catch (error) {
    console.error("Password change error:", error);
    res.status(500).json({ message: "Unable to change your password." });
  }
});

// Permanently delete account and its transactions
router.delete("/account", authMiddleware, async (req, res) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({
        message: "Enter your password to confirm account deletion.",
      });
    }

    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ message: "Account not found." });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      return res.status(400).json({
        message: "Your password is incorrect. Your account was not deleted.",
      });
    }

    // Delete only transactions belonging to this user.
    await Transaction.deleteMany({ user: user._id });
    await ActivityEvent.deleteMany({ user: user._id });
    await User.deleteOne({ _id: user._id });

    res.json({ message: "Your account has been permanently deleted." });
  } catch (error) {
    console.error("Account deletion error:", error);
    res.status(500).json({
      message: "Unable to delete your account. Please try again.",
    });
  }
});


// FORGOT PASSWORD — REQUEST VERIFICATION CODE
router.post("/forgot-password", async (req, res) => {
  try {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (!email) {
      return res.status(400).json({
        message: "Please enter your email address.",
      });
    }

    const user = await User.findOne({ email });

    // Use the same response whether the account exists or not.
    const genericMessage =
      "If an account exists with that email, a reset code will be sent.";

    if (!user) {
      return res.json({ message: genericMessage });
    }

    // Avoid repeatedly sending codes to the same account.
    const existingReset = await PasswordResetCode.findOne({
      user: user._id,
    });

    if (
      existingReset &&
      Date.now() - existingReset.createdAt.getTime() < 60 * 1000
    ) {
      return res.json({ message: genericMessage });
    }

    await PasswordResetCode.deleteMany({ user: user._id });

    const code = crypto.randomInt(100000, 1000000).toString();
    const codeHash = crypto
      .createHash("sha256")
      .update(code)
      .digest("hex");

    await PasswordResetCode.create({
      user: user._id,
      codeHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    try {
      await sendPasswordResetCode(user.email, code);
    } catch (emailError) {
      await PasswordResetCode.deleteMany({ user: user._id });
      console.error("Password reset email failed:", emailError.message);
    }

    return res.json({ message: genericMessage });
  } catch (error) {
    console.error("Forgot password error:", error);
    return res.status(500).json({
      message: "Unable to process your request right now.",
    });
  }
});


// VERIFY FORGOT PASSWORD CODE
router.post("/verify-reset-code", async (req, res) => {
  try {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    const code =
      typeof req.body.code === "string"
        ? req.body.code.trim()
        : "";

    if (!email || !/^\d{6}$/.test(code)) {
      return res.status(400).json({
        message: "Enter your email and the six-digit code.",
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired verification code.",
      });
    }

    const resetRecord = await PasswordResetCode.findOne({
      user: user._id,
      expiresAt: { $gt: new Date() },
    });

    if (!resetRecord || resetRecord.verifiedAt) {
      return res.status(400).json({
        message: "Invalid or expired verification code.",
      });
    }

    if (resetRecord.attempts >= 5) {
      await PasswordResetCode.deleteOne({ _id: resetRecord._id });

      return res.status(429).json({
        message: "Too many incorrect attempts. Request a new code.",
      });
    }

    const submittedHash = crypto
      .createHash("sha256")
      .update(code)
      .digest("hex");

    if (submittedHash !== resetRecord.codeHash) {
      resetRecord.attempts += 1;
      await resetRecord.save();

      return res.status(400).json({
        message: "Invalid or expired verification code.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    resetRecord.resetTokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    resetRecord.verifiedAt = new Date();

    // Give the verified reset token a short lifetime.
    resetRecord.expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await resetRecord.save();

    return res.json({
      message: "Code verified successfully.",
      resetToken,
    });
  } catch (error) {
    console.error("Verify reset code error:", error);

    return res.status(500).json({
      message: "Unable to verify the code right now.",
    });
  }
});


// RESET PASSWORD USING VERIFIED TOKEN
router.post("/reset-password", async (req, res) => {
  try {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    const resetToken =
      typeof req.body.resetToken === "string"
        ? req.body.resetToken.trim()
        : "";

    const newPassword =
      typeof req.body.newPassword === "string"
        ? req.body.newPassword
        : "";

    if (!email || !resetToken || !newPassword) {
      return res.status(400).json({
        message: "Email, reset token, and new password are required.",
      });
    }

    if (newPassword.length > 200 || !hasValidNewPassword(newPassword)) {
      return res.status(400).json({
        message: "Your new password must be at least 8 characters and include at least one special character.",
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired reset token.",
      });
    }

    const resetTokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    const resetRecord = await PasswordResetCode.findOne({
      user: user._id,
      resetTokenHash,
      verifiedAt: { $ne: null },
      expiresAt: { $gt: new Date() },
    });

    if (!resetRecord) {
      return res.status(400).json({
        message: "Invalid or expired reset token.",
      });
    }

    // The User model's pre-save hook hashes the password.
    user.password = newPassword;
    await user.save();

    // Prevent this token from being reused.
    await PasswordResetCode.deleteMany({ user: user._id });

    return res.json({
      message: "Password reset successfully. You can now log in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      message: "Unable to reset your password right now.",
    });
  }
});


module.exports = router;
