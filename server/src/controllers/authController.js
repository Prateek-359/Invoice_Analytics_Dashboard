const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { pool } = require("../config/db");

function createToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d"
    }
  );
}

// Admin-only (see authRoutes). Creates a user; it does not sign anyone in.
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role = "accountant" } = req.body;

  const [existing] = await pool.execute("SELECT id FROM users WHERE email = ?", [
    email
  ]);

  if (existing.length) {
    throw httpError(409, "Email is already registered");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const [result] = await pool.execute(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
    [name, email, passwordHash, role]
  );

  res.status(201).json({
    user: { id: result.insertId, name, email, role }
  });
});

// Used only to equalise timing when the email is unknown, so response time
// does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const [users] = await pool.execute("SELECT * FROM users WHERE email = ?", [
    email
  ]);

  const user = users[0];
  const passwordMatches = await bcrypt.compare(
    password,
    user ? user.password_hash : DUMMY_HASH
  );

  if (!user || !passwordMatches) {
    throw httpError(401, "Invalid email or password");
  }

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    },
    token: createToken(user)
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

module.exports = {
  register,
  login,
  getMe
};
