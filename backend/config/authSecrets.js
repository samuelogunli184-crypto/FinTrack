function getAdminJwtSecret() {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) return null;
  return secret;
}

module.exports = { getAdminJwtSecret };
