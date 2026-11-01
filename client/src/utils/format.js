const wholeRupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

const withPaise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

// Whole amounts show as "₹12,000"; amounts with paise show both decimals
// ("₹4,498.50") so they never look like "₹4,498.5".
export const currency = {
  format(value) {
    const amount = Number(value) || 0;
    return Math.round(amount * 100) % 100 === 0
      ? wholeRupees.format(amount)
      : withPaise.format(amount);
  }
};

// Chart axis labels in Indian units: 40K, 1.2L, 2Cr.
// (Intl's en-IN compact notation prints thousands as "T", which is confusing.)
export const compactNumber = {
  format(value) {
    const n = Number(value) || 0;
    const abs = Math.abs(n);
    const trim = (x) => String(Math.round(x * 10) / 10);
    if (abs >= 1e7) return `${trim(n / 1e7)}Cr`;
    if (abs >= 1e5) return `${trim(n / 1e5)}L`;
    if (abs >= 1e3) return `${trim(n / 1e3)}K`;
    return String(n);
  }
};

// Today's date as YYYY-MM-DD in the browser's own timezone.
// (new Date().toISOString() is UTC and can be "yesterday" in India early morning.)
export function localDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// "2026-07-05" -> "05 Jul 2026" (no timezone conversion involved)
export function formatDate(value) {
  if (!value) return "-";
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

// "2026-07" -> "Jul 26"
export function formatMonth(value) {
  const [y, m] = String(value).split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit"
  });
}

export function labelize(value) {
  return String(value).replace(/_/g, " ");
}

export const canWrite = (role) => role === "admin" || role === "accountant";
export const isAdmin = (role) => role === "admin";

// qty * price rounded to paise
export function lineAmount(quantity, unitPrice) {
  return Math.round(Number(quantity || 0) * Math.round(Number(unitPrice || 0) * 100)) / 100;
}
