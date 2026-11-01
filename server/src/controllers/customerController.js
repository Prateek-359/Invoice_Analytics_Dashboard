const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { pool } = require("../config/db");
const { buildPagination, parsePagination } = require("../utils/pagination");

const listCustomers = asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = parsePagination(req.query);
  const search = `%${req.query.search || ""}%`;
  const where = "WHERE c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?";

  const [[{ total }]] = await pool.execute(
    `SELECT COUNT(*) AS total FROM customers c ${where}`,
    [search, search, search]
  );

  // page/pageSize are clamped integers (see parsePagination), so they are
  // safe to inline; MySQL prepared statements reject placeholders in LIMIT.
  const [customers] = await pool.execute(
    `SELECT
       c.*,
       COALESCE(s.invoice_count, 0) AS invoice_count,
       COALESCE(s.total_invoiced, 0) AS total_invoiced
     FROM customers c
     LEFT JOIN (
       SELECT
         customer_id,
         COUNT(*) AS invoice_count,
         SUM(CASE WHEN status <> 'void' THEN total_amount ELSE 0 END) AS total_invoiced
       FROM invoices
       GROUP BY customer_id
     ) s ON s.customer_id = c.id
     ${where}
     ORDER BY c.created_at DESC, c.id DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    [search, search, search]
  );

  res.json({ customers, pagination: buildPagination(page, pageSize, total) });
});

const listCustomerOptions = asyncHandler(async (_req, res) => {
  const [customers] = await pool.execute(
    "SELECT id, name FROM customers ORDER BY name"
  );
  res.json({ customers });
});

const createCustomer = asyncHandler(async (req, res) => {
  const { name, email, phone, address } = req.body;

  const [result] = await pool.execute(
    "INSERT INTO customers (name, email, phone, address) VALUES (?, ?, ?, ?)",
    [name, email || null, phone || null, address || null]
  );

  const [customers] = await pool.execute("SELECT * FROM customers WHERE id = ?", [
    result.insertId
  ]);

  res.status(201).json({ customer: customers[0] });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, email, phone, address } = req.body;

  const [result] = await pool.execute(
    `UPDATE customers
     SET name = ?, email = ?, phone = ?, address = ?
     WHERE id = ?`,
    [name, email || null, phone || null, address || null, id]
  );

  if (!result.affectedRows) {
    throw httpError(404, "Customer not found");
  }

  const [customers] = await pool.execute("SELECT * FROM customers WHERE id = ?", [
    id
  ]);

  res.json({ customer: customers[0] });
});

const deleteCustomer = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [invoices] = await pool.execute(
    "SELECT id FROM invoices WHERE customer_id = ? LIMIT 1",
    [id]
  );

  if (invoices.length) {
    throw httpError(409, "Customer has invoices and cannot be deleted");
  }

  const [result] = await pool.execute("DELETE FROM customers WHERE id = ?", [id]);

  if (!result.affectedRows) {
    throw httpError(404, "Customer not found");
  }

  res.status(204).send();
});

module.exports = {
  listCustomers,
  listCustomerOptions,
  createCustomer,
  updateCustomer,
  deleteCustomer
};
