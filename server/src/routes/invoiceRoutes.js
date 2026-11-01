const { Router } = require("express");
const { body, param, query } = require("express-validator");
const {
  createInvoice,
  getInvoice,
  listInvoices,
  voidInvoice
} = require("../controllers/invoiceController");
const { authRequired, canWrite } = require("../middleware/auth");
const refreshStatuses = require("../middleware/refreshStatuses");
const validate = require("../middleware/validate");

const router = Router();

router.use(authRequired);
router.use(refreshStatuses);

// "open" is a shortcut for every invoice that can still receive a payment.
const STATUSES = ["sent", "partial", "paid", "overdue", "void", "open"];
const twoDecimals = { decimal_digits: "0,2" };

router.get(
  "/",
  [
    query("status").optional({ values: "falsy" }).isIn(STATUSES),
    query("customerId").optional({ values: "falsy" }).isInt({ min: 1 }),
    query("from").optional({ values: "falsy" }).isISO8601(),
    query("to").optional({ values: "falsy" }).isISO8601(),
    query("page").optional().isInt({ min: 1 }).withMessage("page must be 1 or more"),
    query("pageSize")
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage("pageSize must be between 1 and 100")
  ],
  validate,
  listInvoices
);

router.get("/:id", [param("id").isInt({ min: 1 })], validate, getInvoice);

router.post(
  "/",
  canWrite,
  [
    body("customer_id").isInt({ min: 1 }).withMessage("Customer is required"),
    body("invoice_number").optional({ values: "falsy" }).trim().isLength({ max: 40 }),
    body("issue_date").isISO8601().withMessage("Issue date is required"),
    body("due_date")
      .isISO8601()
      .withMessage("Due date is required")
      .custom((value, { req }) => {
        if (String(value).slice(0, 10) < String(req.body.issue_date).slice(0, 10)) {
          throw new Error("Due date cannot be before the issue date");
        }
        return true;
      }),
    body("items")
      .isArray({ min: 1, max: 100 })
      .withMessage("Add between 1 and 100 line items"),
    body("items.*.description")
      .trim()
      .notEmpty()
      .withMessage("Item description is required"),
    body("items.*.quantity")
      .isDecimal(twoDecimals)
      .withMessage("Quantity can have at most 2 decimal places")
      .bail()
      .isFloat({ gt: 0, lt: 1000000 })
      .withMessage("Quantity must be greater than 0"),
    body("items.*.unit_price")
      .isDecimal(twoDecimals)
      .withMessage("Unit price can have at most 2 decimal places")
      .bail()
      .isFloat({ gt: 0, lt: 1000000000 })
      .withMessage("Unit price must be greater than 0"),
    body("notes").optional({ values: "falsy" }).trim()
  ],
  validate,
  createInvoice
);

router.patch(
  "/:id/void",
  canWrite,
  [param("id").isInt({ min: 1 })],
  validate,
  voidInvoice
);

module.exports = router;
