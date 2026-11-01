const jwt = require("jsonwebtoken");
const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { pool } = require("../config/db");

const authRequired = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    throw httpError(401, "Authentication token is required");
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (_error) {
    throw httpError(401, "Invalid or expired token");
  }

  // The role always comes from the database, never from the token, so a
  // demoted or deleted user loses access immediately.
  const [users] = await pool.execute(
    "SELECT id, name, email, role FROM users WHERE id = ?",
    [payload.id]
  );

  if (!users.length) {
    throw httpError(401, "User no longer exists");
  }

  req.user = users[0];
  next();
});

function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(httpError(403, "You do not have permission for this action"));
    }
    next();
  };
}

// Viewers are read-only. Accountants and admins may change data.
const canWrite = requireRole("admin", "accountant");
const adminOnly = requireRole("admin");

module.exports = {
  authRequired,
  requireRole,
  canWrite,
  adminOnly
};
