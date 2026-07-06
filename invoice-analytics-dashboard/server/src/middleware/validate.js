const { validationResult } = require("express-validator");
const httpError = require("../utils/httpError");

function validate(req, _res, next) {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const error = httpError(400, "Validation failed");
  error.details = result.array();
  next(error);
}

module.exports = validate;

