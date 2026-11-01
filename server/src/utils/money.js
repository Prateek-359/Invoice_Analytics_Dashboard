// All money maths is done in integer cents to avoid floating-point drift
// (e.g. 0.1 + 0.2 !== 0.3). Convert at the edges only.

function toCents(value) {
  return Math.round(Number(value || 0) * 100);
}

function fromCents(cents) {
  return Math.round(cents) / 100;
}

// qty * price rounded to 2 decimals, computed in cents.
function lineTotal(quantity, unitPrice) {
  return fromCents(Math.round(Number(quantity) * toCents(unitPrice)));
}

module.exports = { toCents, fromCents, lineTotal };
