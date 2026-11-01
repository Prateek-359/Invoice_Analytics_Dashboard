function notFoundHandler(req, _res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

function errorHandler(error, _req, res, _next) {
  const isProduction = process.env.NODE_ENV === "production";
  let statusCode = error.statusCode || 500;
  let message = error.message || "Internal server error";

  // Malformed JSON bodies
  if (error.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Request body is not valid JSON";
  }

  // MySQL duplicate key (e.g. an invoice number or email already exists)
  if (error.code === "ER_DUP_ENTRY") {
    statusCode = 409;
    message = /invoices?_number|invoice_number/.test(error.message)
      ? "Invoice number already exists"
      : /email/.test(error.message)
        ? "Email is already registered"
        : "A record with the same value already exists";
  }

  if (statusCode >= 500) {
    console.error(error);
    // Never leak SQL or stack details to the client in production.
    if (isProduction) {
      message = "Internal server error";
    }
  }

  const payload = { message };

  if (!isProduction && error.details) {
    payload.details = error.details;
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler
};
