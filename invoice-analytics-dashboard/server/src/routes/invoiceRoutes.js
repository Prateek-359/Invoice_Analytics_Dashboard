const { Router } = require("express");
const { body, param } = require("express-validator");
const {
  createInvoice,
  getInvoice,
  listInvoices,
  voidInvoice
} = require("../controllers/invoiceController");
const { authRequired } = require("../middleware/auth");
const validate = require("../middleware/validate");

const router = Router();

router.use(authRequired);

router.get("/", listInvoices);
router.get("/:id", [param("id").isInt({ min: 1 })], validate, getInvoice);

router.post(
  "/",
  [
    body("customer_id").isInt({ min: 1 }).withMessage("Customer is required"),
    body("invoice_number").optional({ values: "falsy" }).trim(),
    body("issue_date").isISO8601().withMessage("Issue date is required"),
    body("due_date").isISO8601().withMessage("Due date is required"),
    body("items").isArray({ min: 1 }).withMessage("At least one item is required"),
    body("items.*.description")
      .trim()
      .notEmpty()
      .withMessage("Item description is required"),
    body("items.*.quantity").isFloat({ gt: 0 }),
    body("items.*.unit_price").isFloat({ gt: 0 }),
    body("notes").optional({ values: "falsy" }).trim()
  ],
  validate,
  createInvoice
);

router.patch("/:id/void", [param("id").isInt({ min: 1 })], validate, voidInvoice);

module.exports = router;

