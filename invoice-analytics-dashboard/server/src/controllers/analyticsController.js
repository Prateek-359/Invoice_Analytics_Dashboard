const asyncHandler = require("../utils/asyncHandler");
const { pool } = require("../config/db");

const getSummary = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT
       COALESCE(SUM(i.total_amount), 0) AS total_invoiced,
       COALESCE(SUM(payment_totals.total_paid), 0) AS revenue_collected,
       COALESCE(SUM(i.total_amount - COALESCE(payment_totals.total_paid, 0)), 0) AS outstanding_due,
       COALESCE(SUM(
         CASE
           WHEN i.due_date < CURDATE() AND i.status != 'paid'
           THEN i.total_amount - COALESCE(payment_totals.total_paid, 0)
           ELSE 0
         END
       ), 0) AS overdue_amount,
       COUNT(i.id) AS invoice_count,
       SUM(CASE WHEN i.status = 'paid' THEN 1 ELSE 0 END) AS paid_count,
       SUM(CASE WHEN i.status = 'overdue' THEN 1 ELSE 0 END) AS overdue_count
     FROM invoices i
     LEFT JOIN (
       SELECT invoice_id, COALESCE(SUM(amount_paid), 0) AS total_paid
       FROM payments
       GROUP BY invoice_id
     ) payment_totals ON payment_totals.invoice_id = i.id`
  );

  const summary = rows[0];
  const collectionRate =
    Number(summary.total_invoiced) > 0
      ? (Number(summary.revenue_collected) / Number(summary.total_invoiced)) *
        100
      : 0;

  res.json({
    summary: {
      ...summary,
      collection_rate: Number(collectionRate.toFixed(2))
    }
  });
});

const getStatusBreakdown = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT status, COUNT(*) AS count
     FROM invoices
     GROUP BY status
     ORDER BY count DESC`
  );

  res.json({ statusBreakdown: rows });
});

const getRevenueTrend = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT
       DATE_FORMAT(payment_date, '%Y-%m') AS month,
       COALESCE(SUM(amount_paid), 0) AS revenue
     FROM payments
     GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
     ORDER BY month`
  );

  res.json({ revenueTrend: rows });
});

const getTopCustomers = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT
       c.name AS customer_name,
       COALESCE(SUM(i.total_amount), 0) AS total_invoiced,
       COALESCE(SUM(payment_totals.total_paid), 0) AS total_paid
     FROM customers c
     JOIN invoices i ON i.customer_id = c.id
     LEFT JOIN (
       SELECT invoice_id, COALESCE(SUM(amount_paid), 0) AS total_paid
       FROM payments
       GROUP BY invoice_id
     ) payment_totals ON payment_totals.invoice_id = i.id
     GROUP BY c.id
     ORDER BY total_invoiced DESC
     LIMIT 5`
  );

  res.json({ topCustomers: rows });
});

module.exports = {
  getSummary,
  getStatusBreakdown,
  getRevenueTrend,
  getTopCustomers
};
