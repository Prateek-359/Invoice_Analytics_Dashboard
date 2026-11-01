const { pool } = require("../config/db");
const { toCents } = require("./money");
const { todayISO } = require("./dates");

// Pure function: easy to unit test. `dueDate` is a YYYY-MM-DD string.
function calculateInvoiceStatus(totalAmount, totalPaid, dueDate, today = todayISO()) {
  const total = toCents(totalAmount);
  const paid = toCents(totalPaid);
  const due = String(dueDate).slice(0, 10);

  if (total > 0 && paid >= total) {
    return "paid";
  }

  if (due < today) {
    return "overdue";
  }

  if (paid > 0) {
    return "partial";
  }

  return "sent";
}

async function recalculateInvoiceStatus(invoiceId, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT
       i.id,
       i.status,
       i.total_amount,
       i.due_date,
       COALESCE((SELECT SUM(p.amount_paid) FROM payments p WHERE p.invoice_id = i.id), 0) AS total_paid
     FROM invoices i
     WHERE i.id = ?`,
    [invoiceId]
  );

  if (!rows.length) {
    return null;
  }

  const invoice = rows[0];

  // A voided invoice stays void; payments can never resurrect it.
  if (invoice.status === "void") {
    return "void";
  }

  const status = calculateInvoiceStatus(
    invoice.total_amount,
    invoice.total_paid,
    invoice.due_date
  );

  if (status !== invoice.status) {
    await connection.execute("UPDATE invoices SET status = ? WHERE id = ?", [
      status,
      invoiceId
    ]);
  }

  return status;
}

// Invoices only become overdue with the passage of time, so nothing would
// ever update them. This moves unpaid, past-due invoices to "overdue".
async function refreshOverdueStatuses(connection = pool) {
  const [result] = await connection.execute(
    `UPDATE invoices
     SET status = 'overdue'
     WHERE status IN ('sent', 'partial') AND due_date < ?`,
    [todayISO()]
  );
  return result.affectedRows;
}

module.exports = {
  calculateInvoiceStatus,
  recalculateInvoiceStatus,
  refreshOverdueStatuses
};
