const { Router } = require("express");
const { body } = require("express-validator");
const { recordPayment } = require("../controllers/paymentController");
const { authRequired, canWrite } = require("../middleware/auth");
const validate = require("../middleware/validate");

const router = Router();

router.use(authRequired);

router.post(
  "/",
  canWrite,
  [
    body("invoice_id").isInt({ min: 1 }).withMessage("Invoice is required"),
    body("amount_paid")
      .isDecimal({ decimal_digits: "0,2" })
      .withMessage("Amount can have at most 2 decimal places")
      .bail()
      .isFloat({ gt: 0, lt: 1000000000 })
      .withMessage("Amount must be positive"),
    body("payment_date").isISO8601().withMessage("Payment date is required"),
    body("payment_method")
      .isIn(["cash", "card", "bank_transfer", "upi", "cheque", "other"])
      .withMessage("Invalid payment method"),
    body("reference_no").optional({ values: "falsy" }).trim().isLength({ max: 80 })
  ],
  validate,
  recordPayment
);

module.exports = router;
