const { pool } = require("../config/db");

function calculateInvoiceStatus(totalAmount, totalPaid, dueDate) {
  const total = Number(totalAmount || 0);
  const paid = Number(totalPaid || 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);

  if (paid >= total && total > 0) {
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
       i.total_amount,
       i.due_date,
       COALESCE(SUM(p.amount_paid), 0) AS total_paid
     FROM invoices i
     LEFT JOIN payments p ON p.invoice_id = i.id
     WHERE i.id = ?
     GROUP BY i.id`,
    [invoiceId]
  );

  if (!rows.length) {
    return null;
  }

  const invoice = rows[0];
  const status = calculateInvoiceStatus(
    invoice.total_amount,
    invoice.total_paid,
    invoice.due_date
  );

  await connection.execute("UPDATE invoices SET status = ? WHERE id = ?", [
    status,
    invoiceId
  ]);

  return status;
}

module.exports = {
  calculateInvoiceStatus,
  recalculateInvoiceStatus
};

