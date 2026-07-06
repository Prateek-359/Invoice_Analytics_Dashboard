const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { pool } = require("../config/db");

const listCustomers = asyncHandler(async (req, res) => {
  const search = `%${req.query.search || ""}%`;
  const [customers] = await pool.execute(
    `SELECT
       c.*,
       COUNT(i.id) AS invoice_count,
       COALESCE(SUM(i.total_amount), 0) AS total_invoiced
     FROM customers c
     LEFT JOIN invoices i ON i.customer_id = c.id
     WHERE c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?
     GROUP BY c.id
     ORDER BY c.created_at DESC`,
    [search, search, search]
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
  createCustomer,
  updateCustomer,
  deleteCustomer
};

