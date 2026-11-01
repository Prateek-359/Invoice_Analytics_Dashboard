const crypto = require("crypto");
const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { pool } = require("../config/db");
const { recalculateInvoiceStatus } = require("../utils/invoiceStatus");
const { fromCents, lineTotal, toCents } = require("../utils/money");
const { buildPagination, parsePagination } = require("../utils/pagination");

// Per-invoice payment totals, reused by the list and detail queries.
const PAYMENT_TOTALS = `(
  SELECT invoice_id, SUM(amount_paid) AS total_paid
  FROM payments
  GROUP BY invoice_id
)`;

function generateInvoiceNumber() {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  return `INV-${stamp}-${crypto.randomInt(10000, 99999)}`;
}

const listInvoices = asyncHandler(async (req, res) => {
  const { status, customerId, from, to, search } = req.query;
  const { page, pageSize, offset } = parsePagination(req.query);
  const values = [];
  const filters = [];

  if (status === "open") {
    filters.push("i.status IN ('sent', 'partial', 'overdue')");
  } else if (status) {
    filters.push("i.status = ?");
    values.push(status);
  }

  if (customerId) {
    filters.push("i.customer_id = ?");
    values.push(customerId);
  }

  if (from) {
    filters.push("i.issue_date >= ?");
    values.push(from);
  }

  if (to) {
    filters.push("i.issue_date <= ?");
    values.push(to);
  }

  if (search) {
    filters.push("(i.invoice_number LIKE ? OR c.name LIKE ?)");
    values.push(`%${search}%`, `%${search}%`);
  }

  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";

  const [[{ total }]] = await pool.execute(
    `SELECT COUNT(*) AS total
     FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     ${whereClause}`,
    values
  );

  const [invoices] = await pool.execute(
    `SELECT
       i.id,
       i.invoice_number,
       i.issue_date,
       i.due_date,
       i.status,
       i.total_amount,
       c.name AS customer_name,
       COALESCE(pt.total_paid, 0) AS total_paid,
       i.total_amount - COALESCE(pt.total_paid, 0) AS balance_due
     FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     LEFT JOIN ${PAYMENT_TOTALS} pt ON pt.invoice_id = i.id
     ${whereClause}
     ORDER BY i.created_at DESC, i.id DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    values
  );

  res.json({ invoices, pagination: buildPagination(page, pageSize, total) });
});

const getInvoice = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [invoices] = await pool.execute(
    `SELECT
       i.*,
       c.name AS customer_name,
       c.email AS customer_email,
       c.phone AS customer_phone,
       c.address AS customer_address,
       COALESCE(pt.total_paid, 0) AS total_paid,
       i.total_amount - COALESCE(pt.total_paid, 0) AS balance_due
     FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     LEFT JOIN ${PAYMENT_TOTALS} pt ON pt.invoice_id = i.id
     WHERE i.id = ?`,
    [id]
  );

  if (!invoices.length) {
    throw httpError(404, "Invoice not found");
  }

  const [items] = await pool.execute(
    "SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY id",
    [id]
  );
  const [payments] = await pool.execute(
    "SELECT * FROM payments WHERE invoice_id = ? ORDER BY payment_date DESC, id DESC",
    [id]
  );

  res.json({
    invoice: {
      ...invoices[0],
      items,
      payments
    }
  });
});

const createInvoice = asyncHandler(async (req, res) => {
  const { customer_id, invoice_number, issue_date, due_date, items, notes } =
    req.body;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [customers] = await connection.execute(
      "SELECT id FROM customers WHERE id = ?",
      [customer_id]
    );

    if (!customers.length) {
      throw httpError(404, "Customer not found");
    }

    // Totals are summed in integer cents so they are always exact.
    const lines = items.map((item) => ({
      description: item.description,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unit_price),
      total: lineTotal(item.quantity, item.unit_price)
    }));
    const totalAmount = fromCents(
      lines.reduce((sum, line) => sum + toCents(line.total), 0)
    );

    const finalInvoiceNumber = invoice_number || generateInvoiceNumber();

    const [invoiceResult] = await connection.execute(
      `INSERT INTO invoices
       (customer_id, invoice_number, issue_date, due_date, status, total_amount, notes)
       VALUES (?, ?, ?, ?, 'sent', ?, ?)`,
      [
        customer_id,
        finalInvoiceNumber,
        issue_date,
        due_date,
        totalAmount,
        notes || null
      ]
    );

    const invoiceId = invoiceResult.insertId;

    for (const line of lines) {
      await connection.execute(
        `INSERT INTO invoice_items
         (invoice_id, description, quantity, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?)`,
        [invoiceId, line.description, line.quantity, line.unitPrice, line.total]
      );
    }

    await recalculateInvoiceStatus(invoiceId, connection);
    await connection.commit();

    const [created] = await pool.execute("SELECT * FROM invoices WHERE id = ?", [
      invoiceId
    ]);

    res.status(201).json({ invoice: created[0] });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});

const voidInvoice = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [rows] = await pool.execute(
    `SELECT
       i.status,
       (SELECT COUNT(*) FROM payments p WHERE p.invoice_id = i.id) AS payment_count
     FROM invoices i
     WHERE i.id = ?`,
    [id]
  );

  if (!rows.length) {
    throw httpError(404, "Invoice not found");
  }

  const { status, payment_count: paymentCount } = rows[0];

  if (status === "void") {
    throw httpError(409, "Invoice is already void");
  }

  if (status === "paid") {
    throw httpError(409, "A paid invoice cannot be voided");
  }

  // Voiding an invoice that already has payments would hide real money.
  if (paymentCount > 0) {
    throw httpError(
      409,
      "This invoice has payments recorded and cannot be voided"
    );
  }

  await pool.execute("UPDATE invoices SET status = 'void' WHERE id = ?", [id]);

  res.json({ message: "Invoice voided successfully" });
});

module.exports = {
  listInvoices,
  getInvoice,
  createInvoice,
  voidInvoice
};
