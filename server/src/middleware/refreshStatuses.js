const asyncHandler = require("../utils/asyncHandler");
const { refreshOverdueStatuses } = require("../utils/invoiceStatus");

const MIN_INTERVAL_MS = 60 * 1000;
let lastRun = 0;

// Keeps "overdue" accurate as time passes. Throttled so busy pages do not
// issue an UPDATE on every request.
const refreshStatuses = asyncHandler(async (_req, _res, next) => {
  const now = Date.now();
  if (now - lastRun >= MIN_INTERVAL_MS) {
    lastRun = now;
    await refreshOverdueStatuses();
  }
  next();
});

module.exports = refreshStatuses;
