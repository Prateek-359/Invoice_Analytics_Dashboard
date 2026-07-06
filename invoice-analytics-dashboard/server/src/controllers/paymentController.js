const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { pool } = require("../config/db");
const { recalculateInvoiceStatus } = require("../utils/invoiceStatus");

const recordPayment = asyncHandler(async (req, res) => {
  const { invoice_id, amount_paid, payment_date, payment_method, reference_no } =
    req.body;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [invoices] = await connection.execute(
      `SELECT
         i.id,
         i.total_amount,
         i.status,
         COALESCE(SUM(p.amount_paid), 0) AS total_paid
       FROM invoices i
       LEFT JOIN payments p ON p.invoice_id = i.id
       WHERE i.id = ?
       GROUP BY i.id
       FOR UPDATE`,
      [invoice_id]
    );

    if (!invoices.length) {
      throw httpError(404, "Invoice not found");
    }

    const invoice = invoices[0];

    if (invoice.status === "void") {
      throw httpError(409, "Cannot record payment for a void invoice");
    }

    const balanceDue =
      Number(invoice.total_amount) - Number(invoice.total_paid || 0);

    if (Number(amount_paid) > balanceDue) {
      throw httpError(400, "Payment amount cannot exceed balance due");
    }

    const [paymentResult] = await connection.execute(
      `INSERT INTO payments
       (invoice_id, amount_paid, payment_date, payment_method, reference_no)
       VALUES (?, ?, ?, ?, ?)`,
      [
        invoice_id,
        Number(amount_paid),
        payment_date,
        payment_method,
        reference_no || null
      ]
    );

    const status = await recalculateInvoiceStatus(invoice_id, connection);
    await connection.commit();

    const [payments] = await pool.execute("SELECT * FROM payments WHERE id = ?", [
      paymentResult.insertId
    ]);

    res.status(201).json({
      payment: payments[0],
      invoice_status: status
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});

module.exports = {
  recordPayment
};

