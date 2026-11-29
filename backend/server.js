require("dotenv").config();

const mongoose = require("mongoose");
const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const adminRoutes = require("./routes/adminRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const isProduction = process.env.NODE_ENV === "production";

const allowedClientOrigins = new Set([
  "https://fintrackbeta.netlify.app",
  ...(isProduction ? [] : [process.env.CLIENT_ORIGIN, process.env.FRONTEND_URL, "http://localhost:5173"]),
].filter(origin => origin && origin !== "*"));
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedClientOrigins.has(origin)),
  credentials: true,
}));
app.use(express.json({
  verify: (req, _res, buffer) => {
    if (req.path === "/api/payments/webhook") req.rawBody = Buffer.from(buffer);
  },
}));

app.use("/api/auth", authRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/payments", paymentRoutes.router);
app.use("/api/analytics", analyticsRoutes);

app.get("/api", (req, res) => {
  res.json({
    message: "Welcome to FinTrack API",
  });
});

// MongoDB connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected successfully");
  })
  .catch((error) => {
    console.log("MongoDB connection failed:", error);
  });

app.listen(PORT, () => {
  console.log(`FinTrack server is running on port ${PORT}`);
});
