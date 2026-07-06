const { Router } = require("express");
const { body } = require("express-validator");
const { getMe, login, register } = require("../controllers/authController");
const { authRequired } = require("../middleware/auth");
const validate = require("../middleware/validate");

const router = Router();

router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password")
      .isLength({ min: 6 })
      .withMessage("Password must be at least 6 characters"),
    body("role").optional().isIn(["admin", "accountant", "viewer"])
  ],
  validate,
  register
);

router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required")
  ],
  validate,
  login
);

router.get("/me", authRequired, getMe);

module.exports = router;

