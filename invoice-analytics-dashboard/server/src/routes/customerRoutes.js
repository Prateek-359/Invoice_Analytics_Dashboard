const { Router } = require("express");
const { body, param } = require("express-validator");
const {
  createCustomer,
  deleteCustomer,
  listCustomers,
  updateCustomer
} = require("../controllers/customerController");
const { authRequired } = require("../middleware/auth");
const validate = require("../middleware/validate");

const router = Router();

router.use(authRequired);

router.get("/", listCustomers);

router.post(
  "/",
  [
    body("name").trim().notEmpty().withMessage("Customer name is required"),
    body("email").optional({ values: "falsy" }).isEmail(),
    body("phone").optional({ values: "falsy" }).isLength({ min: 6 }),
    body("address").optional({ values: "falsy" }).trim()
  ],
  validate,
  createCustomer
);

router.put(
  "/:id",
  [
    param("id").isInt({ min: 1 }),
    body("name").trim().notEmpty().withMessage("Customer name is required"),
    body("email").optional({ values: "falsy" }).isEmail(),
    body("phone").optional({ values: "falsy" }).isLength({ min: 6 }),
    body("address").optional({ values: "falsy" }).trim()
  ],
  validate,
  updateCustomer
);

router.delete("/:id", [param("id").isInt({ min: 1 })], validate, deleteCustomer);

module.exports = router;

