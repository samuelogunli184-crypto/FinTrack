const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const bearerMatch = typeof authHeader === "string" && authHeader.match(/^Bearer\s+(\S+)$/i);

    if (!bearerMatch) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const decoded = jwt.verify(bearerMatch[1], process.env.JWT_SECRET);
    if (typeof decoded.userId !== "string" || !decoded.userId) {
      return res.status(401).json({ message: "Invalid authentication token" });
    }

    req.user = decoded;

    next();
  } catch {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }
};

module.exports = authMiddleware;
