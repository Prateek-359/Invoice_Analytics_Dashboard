const app = require("./server"); // also loads .env
const { testConnection } = require("./config/db");
const { refreshOverdueStatuses } = require("./utils/invoiceStatus");

const PORT = process.env.PORT || 5000;

function validateEnvironment() {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error(
      "JWT_SECRET is not set. Copy server/.env.example to server/.env and set it."
    );
  }

  if (process.env.NODE_ENV === "production" && secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters in production.");
  }
}

async function startServer() {
  validateEnvironment();
  await testConnection();
  await refreshOverdueStatuses();

  // Also refresh once an hour so statuses stay correct on quiet days.
  setInterval(() => {
    refreshOverdueStatuses().catch((error) =>
      console.error("Overdue refresh failed:", error.message)
    );
  }, 60 * 60 * 1000).unref();

  app.listen(PORT, () => {
    console.log(`Invoice API running on port ${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start server:", error.message);
  process.exit(1);
});
