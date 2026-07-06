require("dotenv").config();

const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");
const { recalculateInvoiceStatus } = require("../utils/invoiceStatus");

async function resetTables(connection) {
  await connection.query("SET FOREIGN_KEY_CHECKS = 0");
  await connection.query("TRUNCATE TABLE payments");
  await connection.query("TRUNCATE TABLE invoice_items");
  await connection.query("TRUNCATE TABLE invoices");
  await connection.query("TRUNCATE TABLE customers");
  await connection.query("TRUNCATE TABLE users");
  await connection.query("SET FOREIGN_KEY_CHECKS = 1");
}

async function insertInvoice(connection, invoice, items, payments = []) {
  const totalAmount = items.reduce(
    (sum, item) => sum + item.quantity * item.unit_price,
    0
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

  for (const item of items) {
    await connection.execute(
      `INSERT INTO invoice_items
       (invoice_id, description, quantity, unit_price, line_total)
       VALUES (?, ?, ?, ?, ?)`,
      [
        invoiceId,
        item.description,
        item.quantity,
        item.unit_price,
        item.quantity * item.unit_price
      ]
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
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    await resetTables(connection);

    const passwordHash = await bcrypt.hash("admin123", 10);

    await connection.execute(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      ["Demo Admin", "admin@example.com", passwordHash, "admin"]
    );

    const customers = [
      [
        "Acme Technologies",
        "accounts@acmetech.com",
        "9876543210",
        "Bhubaneswar, Odisha"
      ],
      [
        "BluePeak Retail",
        "billing@bluepeak.com",
        "9123456780",
        "Cuttack, Odisha"
      ],
      [
        "Nimbus Media",
        "finance@nimbusmedia.com",
        "9988776655",
        "Kolkata, West Bengal"
      ],
      [
        "UrbanCraft Studio",
        "hello@urbancraft.com",
        "9090909090",
        "Bengaluru, Karnataka"
      ]
    ];

    const customerIds = [];
    for (const customer of customers) {
      const [result] = await connection.execute(
        "INSERT INTO customers (name, email, phone, address) VALUES (?, ?, ?, ?)",
        customer
      );
      customerIds.push(result.insertId);
    }

    await insertInvoice(
      connection,
      {
        customer_id: customerIds[0],
        invoice_number: "INV-2026-001",
        issue_date: "2026-06-15",
        due_date: "2026-07-15",
        notes: "Website redesign and hosting setup"
      },
      [
        { description: "Website design", quantity: 1, unit_price: 15000 },
        { description: "Hosting setup", quantity: 1, unit_price: 9000 }
      ],
      [
        {
          amount_paid: 12000,
          payment_date: "2026-06-28",
          payment_method: "bank_transfer",
          reference_no: "NEFT-1001"
        }
      ]
    );

    await insertInvoice(
      connection,
      {
        customer_id: customerIds[1],
        invoice_number: "INV-2026-002",
        issue_date: "2026-06-01",
        due_date: "2026-06-20",
        notes: "Inventory dashboard development"
      },
      [
        { description: "Dashboard UI", quantity: 1, unit_price: 8500 },
        { description: "Backend API", quantity: 1, unit_price: 10000 }
      ],
      [
        {
          amount_paid: 18500,
          payment_date: "2026-06-18",
          payment_method: "upi",
          reference_no: "UPI-2241"
        }
      ]
    );

    await insertInvoice(
      connection,
      {
        customer_id: customerIds[2],
        invoice_number: "INV-2026-003",
        issue_date: "2026-06-05",
        due_date: "2026-06-30",
        notes: "Marketing website and monthly support"
      },
      [
        { description: "Landing page development", quantity: 1, unit_price: 22000 },
        { description: "Support package", quantity: 2, unit_price: 5000 }
      ]
    );

    await insertInvoice(
      connection,
      {
        customer_id: customerIds[0],
        invoice_number: "INV-2026-004",
        issue_date: "2026-07-01",
        due_date: "2026-07-25",
        notes: "SEO optimization"
      },
      [{ description: "SEO setup", quantity: 1, unit_price: 12000 }]
    );

    await insertInvoice(
      connection,
      {
        customer_id: customerIds[3],
        invoice_number: "INV-2026-005",
        issue_date: "2026-06-21",
        due_date: "2026-07-05",
        notes: "Brand portfolio site"
      },
      [
        { description: "Portfolio website", quantity: 1, unit_price: 20000 },
        { description: "Content upload", quantity: 1, unit_price: 7000 }
      ],
      [
        {
          amount_paid: 7000,
          payment_date: "2026-06-30",
          payment_method: "card",
          reference_no: "CARD-8812"
        }
      ]
    );

    await connection.commit();
    console.log("Database seeded successfully.");
    console.log("Demo login: admin@example.com / admin123");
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

