const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { getAdminJwtSecret } = require("../config/authSecrets");

module.exports = async function adminMiddleware(req, res, next) {
  try {
    const token = req.cookies?.admin_session || (req.headers.cookie || "").split(";").map(part => part.trim()).find(part => part.startsWith("admin_session="))?.slice("admin_session=".length);
    if (!token) return res.status(401).json({ message: "Admin authentication required" });
    const adminSecret = getAdminJwtSecret();
    if (!adminSecret) return res.status(503).json({ message: "Admin authentication is not configured." });
    const decoded = jwt.verify(token, adminSecret);
    if (decoded.scope !== "admin") return res.status(403).json({ message: "Admin access required" });
    const user = await User.findById(decoded.userId).select("role accountStatus").lean();
    if (!user || user.role !== "admin" || user.accountStatus !== "active") {
      return res.status(403).json({ message: "Admin access required" });
    }
    req.admin = { userId: user._id };
    next();
  } catch {
    return res.status(401).json({ message: "Admin session is invalid or expired" });
  }
};
