const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { getAdminJwtSecret } = require("./authSecrets");

const ADMIN_SESSION_COOKIE = "admin_session";
const ADMIN_SESSION_MAX_AGE = 2 * 60 * 60 * 1000;
const isProduction = process.env.NODE_ENV === "production";
const ADMIN_COOKIE_OPTIONS = { httpOnly: true, sameSite: isProduction ? "none" : "lax", secure: isProduction, path: "/api/admin", maxAge: ADMIN_SESSION_MAX_AGE };

function createSessionId() { return crypto.randomBytes(32).toString("base64url"); }
function hashSessionId(sessionId) { return crypto.createHash("sha256").update(sessionId).digest("hex"); }
function createAdminToken(userId, sessionId = createSessionId()) {
  return { token: jwt.sign({ userId: String(userId), scope: "admin", sid: sessionId }, getAdminJwtSecret(), { expiresIn: "2h" }), sessionId };
}

module.exports = { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE, ADMIN_COOKIE_OPTIONS, createAdminToken, createSessionId, hashSessionId };
