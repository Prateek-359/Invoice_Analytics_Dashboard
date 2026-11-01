const test = require("node:test");
const assert = require("node:assert/strict");

const { toCents, fromCents, lineTotal } = require("../src/utils/money");
const { todayISO } = require("../src/utils/dates");
const { calculateInvoiceStatus } = require("../src/utils/invoiceStatus");
const { parsePagination } = require("../src/utils/pagination");

test("money maths is exact in cents", () => {
  assert.equal(toCents(0.1) + toCents(0.2), toCents(0.3));
  assert.equal(fromCents(toCents(19.99) * 3), 59.97);
  assert.equal(lineTotal(3, 33.33), 99.99);
  assert.equal(lineTotal(1.5, 10), 15);
});

test("todayISO formats local dates", () => {
  assert.equal(todayISO(new Date(2026, 0, 5)), "2026-01-05");
  assert.equal(todayISO(new Date(2026, 11, 31)), "2026-12-31");
});

const TODAY = "2026-07-10";

test("fully paid invoice is paid, even if past due", () => {
  assert.equal(calculateInvoiceStatus(1000, 1000, "2026-06-01", TODAY), "paid");
});

test("unpaid and past due is overdue", () => {
  assert.equal(calculateInvoiceStatus(1000, 0, "2026-07-09", TODAY), "overdue");
});

test("part-paid and past due is overdue", () => {
  assert.equal(calculateInvoiceStatus(1000, 400, "2026-07-09", TODAY), "overdue");
});

test("due today is not yet overdue", () => {
  assert.equal(calculateInvoiceStatus(1000, 0, "2026-07-10", TODAY), "sent");
});

test("part-paid and not due is partial", () => {
  assert.equal(calculateInvoiceStatus(1000, 400, "2026-08-01", TODAY), "partial");
});

test("unpaid and not due is sent", () => {
  assert.equal(calculateInvoiceStatus(1000, 0, "2026-08-01", TODAY), "sent");
});

test("floating point sums still settle an invoice", () => {
  assert.equal(calculateInvoiceStatus(0.3, 0.1 + 0.2, "2026-08-01", TODAY), "paid");
});

test("pagination is clamped to safe integers", () => {
  assert.deepEqual(parsePagination({}), { page: 1, pageSize: 10, offset: 0 });
  assert.deepEqual(parsePagination({ page: "3", pageSize: "20" }), {
    page: 3,
    pageSize: 20,
    offset: 40
  });
  assert.equal(parsePagination({ pageSize: "9999" }).pageSize, 100);
  assert.equal(parsePagination({ page: "-5" }).page, 1);
  assert.equal(parsePagination({ page: "1; DROP TABLE" }).page, 1);
});
