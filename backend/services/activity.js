const ActivityEvent = require("../models/ActivityEvent");
const User = require("../models/User");

async function recordActivity(userId, event, feature, outcome = "success") {
  if (!userId) return;
  const results = await Promise.allSettled([
    ActivityEvent.create({ user: userId, event, feature, outcome }),
    User.updateOne({ _id: userId }, { $set: { lastActivityAt: new Date() } }),
  ]);
  results.filter(result => result.status === "rejected").forEach(result => console.error("Activity recording failed", result.reason?.message));
}

module.exports = recordActivity;
