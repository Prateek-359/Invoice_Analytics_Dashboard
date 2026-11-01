const { Router } = require("express");
const { body, param, query } = require("express-validator");
const {
  createCustomer,
  deleteCustomer,
  listCustomerOptions,
  listCustomers,
  updateCustomer
} = require("../controllers/customerController");
const { adminOnly, authRequired, canWrite } = require("../middleware/auth");
const validate = require("../middleware/validate");

const router = Router();

router.use(authRequired);

const customerFields = [
  body("name").trim().notEmpty().withMessage("Customer name is required"),
  body("email")
    .optional({ values: "falsy" })
    .isEmail()
    .withMessage("Customer email is not valid"),
  body("phone")
    .optional({ values: "falsy" })
    .isLength({ min: 6 })
    .withMessage("Phone must be at least 6 characters"),
  body("address").optional({ values: "falsy" }).trim()
];

router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }).withMessage("page must be 1 or more"),
    query("pageSize")
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage("pageSize must be between 1 and 100")
  ],
  validate,
  listCustomers
);

// Lightweight id + name list for dropdowns (not paginated).
router.get("/options", listCustomerOptions);

router.post("/", canWrite, customerFields, validate, createCustomer);

router.put(
  "/:id",
  canWrite,
  [param("id").isInt({ min: 1 }), ...customerFields],
  validate,
  updateCustomer
);

router.delete(
  "/:id",
  adminOnly,
  [param("id").isInt({ min: 1 })],
  validate,
  deleteCustomer
);

module.exports = router;
