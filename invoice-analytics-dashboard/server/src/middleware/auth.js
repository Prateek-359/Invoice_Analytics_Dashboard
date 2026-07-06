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

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const [users] = await pool.execute(
      "SELECT id, name, email, role FROM users WHERE id = ?",
      [payload.id]
    );

    if (!users.length) {
      throw httpError(401, "User no longer exists");
    }

    req.user = users[0];
    next();
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }
    throw httpError(401, "Invalid or expired token");
  }
});

function requireRole(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(httpError(403, "You do not have permission for this action"));
    }
    next();
  };
}

module.exports = {
  authRequired,
  requireRole
};

