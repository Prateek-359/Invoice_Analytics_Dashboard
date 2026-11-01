require("dotenv").config();

const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");
const { recalculateInvoiceStatus } = require("../utils/invoiceStatus");
const { lineTotal, fromCents, toCents } = require("../utils/money");
const { todayISO } = require("../utils/dates");

// Dates are relative to "today" so the demo always has a healthy mix of
// paid, partial, open and overdue invoices, however old this project gets.
function daysFromToday(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return todayISO(d);
}

// TRUNCATE is DDL: MySQL commits it immediately and it cannot be rolled back,
// so it runs on its own, before the transactional inserts below.
async function resetTables(connection) {
  await connection.query("SET FOREIGN_KEY_CHECKS = 0");
  for (const table of ["payments", "invoice_items", "invoices", "customers", "users"]) {
    await connection.query(`TRUNCATE TABLE ${table}`);
  }
  await connection.query("SET FOREIGN_KEY_CHECKS = 1");
}

async function insertInvoice(connection, invoice, items, payments = []) {
  const lines = items.map((item) => ({
    ...item,
    total: lineTotal(item.quantity, item.unit_price)
  }));
  const totalAmount = fromCents(
    lines.reduce((sum, line) => sum + toCents(line.total), 0)
  );

  const [invoiceResult] = await connection.execute(
    `INSERT INTO invoices
     (customer_id, invoice_number, issue_date, due_date, status, total_amount, notes)
     VALUES (?, ?, ?, ?, 'sent', ?, ?)`,
    [
      invoice.customer_id,
      invoice.invoice_number,
      invoice.issue_date,
      invoice.due_date,
      totalAmount,
      invoice.notes || null
    ]
  );

  const invoiceId = invoiceResult.insertId;

  for (const line of lines) {
    await connection.execute(
      `INSERT INTO invoice_items
       (invoice_id, description, quantity, unit_price, line_total)
       VALUES (?, ?, ?, ?, ?)`,
      [invoiceId, line.description, line.quantity, line.unit_price, line.total]
    );
  }

  for (const payment of payments) {
    await connection.execute(
      `INSERT INTO payments
       (invoice_id, amount_paid, payment_date, payment_method, reference_no)
       VALUES (?, ?, ?, ?, ?)`,
      [
        invoiceId,
        payment.amount_paid,
        payment.payment_date,
        payment.payment_method,
        payment.reference_no || null
      ]
    );
  }

  await recalculateInvoiceStatus(invoiceId, connection);
}

async function seed() {
  if (process.env.NODE_ENV === "production" && process.argv[2] !== "--force") {
    console.error(
      "Refusing to seed: NODE_ENV=production. Seeding DELETES ALL DATA.\n" +
        "Run with --force only if you really mean it."
    );
    process.exitCode = 1;
    await pool.end();
    return;
  }

  const connection = await pool.getConnection();

  try {
    await resetTables(connection);
    await connection.beginTransaction();

    const users = [
      ["Demo Admin", "admin@example.com", "admin123", "admin"],
      ["Demo Accountant", "accountant@example.com", "accountant123", "accountant"],
      ["Demo Viewer", "viewer@example.com", "viewer12345", "viewer"]
    ];

    for (const [name, email, password, role] of users) {
      await connection.execute(
        "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
        [name, email, await bcrypt.hash(password, 10), role]
      );
    }

    const customers = [
      ["Acme Technologies", "accounts@acmetech.com", "9876543210", "Bhubaneswar, Odisha"],
      ["BluePeak Retail", "billing@bluepeak.com", "9123456780", "Cuttack, Odisha"],
      ["Nimbus Media", "finance@nimbusmedia.com", "9988776655", "Kolkata, West Bengal"],
      ["UrbanCraft Studio", "hello@urbancraft.com", "9090909090", "Bengaluru, Karnataka"]
    ];

    const ids = [];
    for (const customer of customers) {
      const [result] = await connection.execute(
        "INSERT INTO customers (name, email, phone, address) VALUES (?, ?, ?, ?)",
        customer
      );
      ids.push(result.insertId);
    }

    const d = daysFromToday;
    const n = (index) => `INV-DEMO-${String(index).padStart(3, "0")}`;

    // paid
    await insertInvoice(
      connection,
      { customer_id: ids[0], invoice_number: n(1), issue_date: d(-150), due_date: d(-120), notes: "Website redesign" },
      [{ description: "Website design", quantity: 1, unit_price: 28000 }, { description: "Hosting setup", quantity: 1, unit_price: 12000 }],
      [{ amount_paid: 40000, payment_date: d(-125), payment_method: "bank_transfer", reference_no: "NEFT-1001" }]
    );
    // paid in two instalments
    await insertInvoice(
      connection,
      { customer_id: ids[1], invoice_number: n(2), issue_date: d(-120), due_date: d(-90), notes: "Inventory dashboard" },
      [{ description: "Dashboard UI", quantity: 1, unit_price: 15000 }, { description: "Backend API", quantity: 1, unit_price: 18000 }],
      [
        { amount_paid: 20000, payment_date: d(-105), payment_method: "upi", reference_no: "UPI-2241" },
        { amount_paid: 13000, payment_date: d(-92), payment_method: "upi", reference_no: "UPI-2290" }
      ]
    );
    // part-paid and past due -> overdue
    await insertInvoice(
      connection,
      { customer_id: ids[2], invoice_number: n(3), issue_date: d(-90), due_date: d(-60), notes: "Marketing site + support" },
      [{ description: "Landing page development", quantity: 1, unit_price: 22000 }, { description: "Support package", quantity: 2, unit_price: 4000 }],
      [{ amount_paid: 20000, payment_date: d(-70), payment_method: "cheque", reference_no: "CHQ-5521" }]
    );
    // paid
    await insertInvoice(
      connection,
      { customer_id: ids[0], invoice_number: n(4), issue_date: d(-60), due_date: d(-30), notes: "SEO optimisation" },
      [{ description: "SEO setup", quantity: 1, unit_price: 18000 }],
      [{ amount_paid: 18000, payment_date: d(-35), payment_method: "bank_transfer", reference_no: "NEFT-1044" }]
    );
    // unpaid and past due -> overdue
    await insertInvoice(
      connection,
      { customer_id: ids[3], invoice_number: n(5), issue_date: d(-45), due_date: d(-15), notes: "Brand portfolio site" },
      [{ description: "Portfolio website", quantity: 1, unit_price: 20000 }, { description: "Content upload", quantity: 1, unit_price: 7000 }]
    );
    // part-paid, not yet due -> partial
    await insertInvoice(
      connection,
      { customer_id: ids[1], invoice_number: n(6), issue_date: d(-30), due_date: d(15), notes: "Checkout improvements" },
      [{ description: "Checkout redesign", quantity: 1, unit_price: 21000 }],
      [{ amount_paid: 8000, payment_date: d(-10), payment_method: "upi", reference_no: "UPI-3310" }]
    );
    // unpaid, not yet due -> sent
    await insertInvoice(
      connection,
      { customer_id: ids[2], invoice_number: n(7), issue_date: d(-12), due_date: d(18), notes: "Monthly support" },
      [{ description: "Support package", quantity: 3, unit_price: 5000 }]
    );
    // unpaid, not yet due -> sent
    await insertInvoice(
      connection,
      { customer_id: ids[0], invoice_number: n(8), issue_date: d(-3), due_date: d(27), notes: "Analytics add-on" },
      [{ description: "Analytics integration", quantity: 1, unit_price: 12000 }]
    );
    // paid
    await insertInvoice(
      connection,
      { customer_id: ids[3], invoice_number: n(9), issue_date: d(-20), due_date: d(10), notes: "Logo refresh" },
      [{ description: "Logo refresh", quantity: 1, unit_price: 9500 }],
      [{ amount_paid: 9500, payment_date: d(-5), payment_method: "card", reference_no: "CARD-8812" }]
    );

    await connection.commit();
    console.log("Database seeded successfully.");
    console.log("Demo logins:");
    for (const [, email, password, role] of users) {
      console.log(`  ${role.padEnd(10)} ${email} / ${password}`);
    }
  } catch (error) {
    await connection.rollback();
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

seed();
