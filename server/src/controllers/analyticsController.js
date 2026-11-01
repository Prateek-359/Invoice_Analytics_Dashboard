const asyncHandler = require("../utils/asyncHandler");
const { pool } = require("../config/db");

const PAYMENT_TOTALS = `(
  SELECT invoice_id, SUM(amount_paid) AS total_paid
  FROM payments
  GROUP BY invoice_id
)`;

// Void invoices are cancelled, so they are excluded from every money figure.
const getSummary = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT
       COALESCE(SUM(i.total_amount), 0) AS total_invoiced,
       COALESCE(SUM(COALESCE(pt.total_paid, 0)), 0) AS revenue_collected,
       COALESCE(SUM(i.total_amount - COALESCE(pt.total_paid, 0)), 0) AS outstanding_due,
       COALESCE(SUM(
         CASE WHEN i.status = 'overdue'
           THEN i.total_amount - COALESCE(pt.total_paid, 0)
           ELSE 0
         END
       ), 0) AS overdue_amount,
       COUNT(i.id) AS invoice_count,
       COALESCE(SUM(CASE WHEN i.status = 'paid' THEN 1 ELSE 0 END), 0) AS paid_count,
       COALESCE(SUM(CASE WHEN i.status = 'overdue' THEN 1 ELSE 0 END), 0) AS overdue_count
     FROM invoices i
     LEFT JOIN ${PAYMENT_TOTALS} pt ON pt.invoice_id = i.id
     WHERE i.status <> 'void'`
  );

  const summary = rows[0];
  const collectionRate =
    Number(summary.total_invoiced) > 0
      ? (Number(summary.revenue_collected) / Number(summary.total_invoiced)) * 100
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

// Last 12 months, with empty months filled in as zero so the chart has no gaps.
const getRevenueTrend = asyncHandler(async (_req, res) => {
  const months = [];
  const now = new Date();
  for (let offset = 11; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const [rows] = await pool.execute(
    `SELECT
       DATE_FORMAT(p.payment_date, '%Y-%m') AS month,
       COALESCE(SUM(p.amount_paid), 0) AS revenue
     FROM payments p
     JOIN invoices i ON i.id = p.invoice_id
     WHERE i.status <> 'void' AND p.payment_date >= ?
     GROUP BY DATE_FORMAT(p.payment_date, '%Y-%m')`,
    [`${months[0]}-01`]
  );

  const byMonth = new Map(rows.map((row) => [row.month, Number(row.revenue)]));

  res.json({
    revenueTrend: months.map((month) => ({
      month,
      revenue: byMonth.get(month) || 0
    }))
  });
});

const getTopCustomers = asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT
       c.name AS customer_name,
       COALESCE(SUM(i.total_amount), 0) AS total_invoiced,
       COALESCE(SUM(COALESCE(pt.total_paid, 0)), 0) AS total_paid
     FROM customers c
     JOIN invoices i ON i.customer_id = c.id AND i.status <> 'void'
     LEFT JOIN ${PAYMENT_TOTALS} pt ON pt.invoice_id = i.id
     GROUP BY c.id, c.name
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
