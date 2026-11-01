const { Router } = require("express");
const {
  getRevenueTrend,
  getStatusBreakdown,
  getSummary,
  getTopCustomers
} = require("../controllers/analyticsController");
const { authRequired } = require("../middleware/auth");
const refreshStatuses = require("../middleware/refreshStatuses");

const router = Router();

router.use(authRequired);
router.use(refreshStatuses);

router.get("/summary", getSummary);
router.get("/status-breakdown", getStatusBreakdown);
router.get("/revenue-trend", getRevenueTrend);
router.get("/top-customers", getTopCustomers);

module.exports = router;
