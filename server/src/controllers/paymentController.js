const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { pool } = require("../config/db");
const { recalculateInvoiceStatus } = require("../utils/invoiceStatus");
const { toCents } = require("../utils/money");

const recordPayment = asyncHandler(async (req, res) => {
  const { invoice_id, amount_paid, payment_date, payment_method, reference_no } =
    req.body;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock the invoice row first. Two simultaneous payments for the same
    // invoice now queue up here, so they cannot both pass the balance check.
    const [invoices] = await connection.execute(
      "SELECT id, total_amount, status FROM invoices WHERE id = ? FOR UPDATE",
      [invoice_id]
    );

    if (!invoices.length) {
      throw httpError(404, "Invoice not found");
    }

    const invoice = invoices[0];

    if (invoice.status === "void") {
      throw httpError(409, "Cannot record payment for a void invoice");
    }

    const [[{ total_paid: totalPaid }]] = await connection.execute(
      "SELECT COALESCE(SUM(amount_paid), 0) AS total_paid FROM payments WHERE invoice_id = ?",
      [invoice_id]
    );

    const balanceCents = toCents(invoice.total_amount) - toCents(totalPaid);

    if (balanceCents <= 0) {
      throw httpError(409, "This invoice is already fully paid");
    }

    if (toCents(amount_paid) > balanceCents) {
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
