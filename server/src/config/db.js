const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "invoice_dashboard",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
  // Return DATE columns as "YYYY-MM-DD" strings instead of JS Date objects.
  // Date objects get shifted by the server timezone when serialised to JSON,
  // which made due dates show one day early on servers ahead of UTC (e.g. IST).
  dateStrings: ["DATE"]
});

async function testConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    console.log("Connected to MySQL database");
  } finally {
    connection.release();
  }
}

module.exports = {
  pool,
  testConnection
};
