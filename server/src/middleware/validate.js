const { validationResult } = require("express-validator");
const httpError = require("../utils/httpError");

function validate(req, _res, next) {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const details = result.array();
  // Surface the real reason to the UI instead of a bare "Validation failed".
  const message = [
    ...new Set(
      details.map((item) =>
        item.msg && item.msg !== "Invalid value"
          ? item.msg
          : `${item.path} is invalid`
      )
    )
  ].join(". ");

  const error = httpError(400, message);
  error.details = details;
  next(error);
}

module.exports = validate;
