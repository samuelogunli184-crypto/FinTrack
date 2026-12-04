const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { getAdminJwtSecret } = require("../config/authSecrets");
const { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE, ADMIN_COOKIE_OPTIONS, createAdminToken, hashSessionId } = require("../config/adminSession");
const AdminSession = require("../models/AdminSession");

module.exports = async function adminMiddleware(req, res, next) {
  try {
    const token = req.cookies?.[ADMIN_SESSION_COOKIE] || (req.headers.cookie || "").split(";").map(part => part.trim()).find(part => part.startsWith(`${ADMIN_SESSION_COOKIE}=`))?.slice(ADMIN_SESSION_COOKIE.length + 1);
    if (!token) return res.status(401).json({ message: "Admin authentication required" });
    const adminSecret = getAdminJwtSecret();
    if (!adminSecret) return res.status(503).json({ message: "Admin authentication is not configured." });
    const decoded = jwt.verify(token, adminSecret);
    if (decoded.scope !== "admin") return res.status(403).json({ message: "Admin access required" });
    if (!decoded.sid) return res.status(401).json({ message: "Admin session is invalid or expired" });
    const session = await AdminSession.findOne({ sessionHash: hashSessionId(decoded.sid), user: decoded.userId, revokedAt: null }).lean();
    if (!session || session.expiresAt <= new Date()) return res.status(401).json({ message: "Admin session is invalid or expired" });
    const user = await User.findById(decoded.userId).select("role accountStatus").lean();
    if (!user || user.role !== "admin" || user.accountStatus !== "active") {
      return res.status(403).json({ message: "Admin access required" });
    }
    req.admin = { userId: user._id };
    const { token: refreshedToken } = createAdminToken(user._id, decoded.sid);
    await AdminSession.updateOne({ _id: session._id, revokedAt: null }, { $set: { expiresAt: new Date(Date.now() + ADMIN_SESSION_MAX_AGE) } });
    if (typeof res.cookie === "function") res.cookie(ADMIN_SESSION_COOKIE, refreshedToken, ADMIN_COOKIE_OPTIONS);
    next();
  } catch {
    return res.status(401).json({ message: "Admin session is invalid or expired" });
  }
};
