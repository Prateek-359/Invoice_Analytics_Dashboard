const { Router } = require("express");
const { body } = require("express-validator");
const { getMe, login, register } = require("../controllers/authController");
const { adminOnly, authRequired } = require("../middleware/auth");
const { loginLimiter } = require("../middleware/rateLimit");
const validate = require("../middleware/validate");

const router = Router();

// Only a signed-in admin can create users. (It used to be public, which let
// anyone register themselves as an admin.)
router.post(
  "/register",
  authRequired,
  adminOnly,
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must be at least 8 characters"),
    body("role")
      .optional()
      .isIn(["admin", "accountant", "viewer"])
      .withMessage("Role must be admin, accountant or viewer")
  ],
  validate,
  register
);

router.post(
  "/login",
  loginLimiter,
  [
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required")
  ],
  validate,
  login
);

router.get("/me", authRequired, getMe);

module.exports = router;
