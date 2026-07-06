const { Router } = require("express");
const { body } = require("express-validator");
const { recordPayment } = require("../controllers/paymentController");
const { authRequired } = require("../middleware/auth");
const validate = require("../middleware/validate");

const router = Router();

router.use(authRequired);

router.post(
  "/",
  [
    body("invoice_id").isInt({ min: 1 }).withMessage("Invoice is required"),
    body("amount_paid").isFloat({ gt: 0 }).withMessage("Amount must be positive"),
    body("payment_date").isISO8601().withMessage("Payment date is required"),
    body("payment_method")
      .isIn(["cash", "card", "bank_transfer", "upi", "cheque", "other"])
      .withMessage("Invalid payment method"),
    body("reference_no").optional({ values: "falsy" }).trim()
  ],
  validate,
  recordPayment
);

module.exports = router;

