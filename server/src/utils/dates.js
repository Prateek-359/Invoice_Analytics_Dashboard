// Returns today's date as YYYY-MM-DD in the server's local timezone.
// Dates are handled as plain strings so there is no timezone shifting.
function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

module.exports = { todayISO };
