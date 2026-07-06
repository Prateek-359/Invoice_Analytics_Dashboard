const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { pool } = require("../config/db");
const { recalculateInvoiceStatus } = require("../utils/invoiceStatus");

const listInvoices = asyncHandler(async (req, res) => {
  const { status, customerId, from, to } = req.query;
  const values = [];
  const filters = [];

  if (status) {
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

  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";

  const [invoices] = await pool.execute(
    `SELECT
       i.id,
       i.invoice_number,
       i.issue_date,
       i.due_date,
       i.status,
       i.total_amount,
       c.name AS customer_name,
       COALESCE(SUM(p.amount_paid), 0) AS total_paid,
       i.total_amount - COALESCE(SUM(p.amount_paid), 0) AS balance_due
     FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     LEFT JOIN payments p ON p.invoice_id = i.id
     ${whereClause}
     GROUP BY i.id
     ORDER BY i.created_at DESC`,
    values
  );

  res.json({ invoices });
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
       COALESCE(SUM(p.amount_paid), 0) AS total_paid,
       i.total_amount - COALESCE(SUM(p.amount_paid), 0) AS balance_due
     FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     LEFT JOIN payments p ON p.invoice_id = i.id
     WHERE i.id = ?
     GROUP BY i.id`,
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

    const totalAmount = items.reduce(
      (sum, item) => sum + Number(item.quantity) * Number(item.unit_price),
      0
    );
    const finalInvoiceNumber =
      invoice_number || `INV-${Date.now().toString().slice(-8)}`;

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

    for (const item of items) {
      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unit_price);
      const lineTotal = quantity * unitPrice;

      await connection.execute(
        `INSERT INTO invoice_items
         (invoice_id, description, quantity, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?)`,
        [invoiceId, item.description, quantity, unitPrice, lineTotal]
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

  const [result] = await pool.execute(
    "UPDATE invoices SET status = 'void' WHERE id = ? AND status != 'paid'",
    [id]
  );

  if (!result.affectedRows) {
    throw httpError(404, "Invoice not found or cannot be voided");
  }

  res.json({ message: "Invoice voided successfully" });
});

module.exports = {
  listInvoices,
  getInvoice,
  createInvoice,
  voidInvoice
};

