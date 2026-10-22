require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");

async function main() {
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if (!process.env.MONGO_URI || !email || !password || password.length < 12) {
    throw new Error("Set MONGO_URI, ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD (at least 12 characters) for this one-time setup.");
  }
  await mongoose.connect(process.env.MONGO_URI);
  const existingAdmin = await User.exists({ role: "admin" });
  if (existingAdmin) throw new Error("An administrator already exists. Use the authenticated administration process for additional accounts.");
  const user = await User.findOne({ email });
  if (!user) throw new Error("No account exists for this email. Create the account through the normal signup flow first.");
  user.role = "admin";
  await user.save();
  console.log(`Administrator role assigned to ${email}. Remove the bootstrap environment variables now.`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
