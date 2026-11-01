import { CreditCard, Eye, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import InvoiceDetail from "../components/InvoiceDetail";
import Pagination from "../components/Pagination";
import api, { errorMessage } from "../services/api";
import { canWrite, currency, formatDate, lineAmount, localDate } from "../utils/format";

const PAGE_SIZE = 10;

// Each line item gets a stable key. (Keying by the description made React
// recreate the input on every keystroke, so typing lost focus after one letter.)
let nextItemKey = 1;
function newItem() {
  return { key: nextItemKey++, description: "", quantity: 1, unit_price: "" };
}

function emptyInvoiceForm() {
  return {
    customer_id: "",
    invoice_number: "",
    issue_date: localDate(),
    due_date: localDate(30),
    notes: "",
    items: [newItem()]
  };
}

function emptyPaymentForm() {
  return {
    invoice_id: "",
    amount_paid: "",
    payment_date: localDate(),
    payment_method: "upi",
    reference_no: ""
  };
}

const STATUS_FILTERS = [
  ["", "All statuses"],
  ["open", "Unpaid (all open)"],
  ["sent", "Sent"],
  ["partial", "Partially paid"],
  ["overdue", "Overdue"],
  ["paid", "Paid"],
  ["void", "Void"]
];

function Invoices({ role }) {
  const [invoices, setInvoices] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [customers, setCustomers] = useState([]);
  const [payable, setPayable] = useState([]);
  const [invoiceForm, setInvoiceForm] = useState(emptyInvoiceForm);
  const [paymentForm, setPaymentForm] = useState(emptyPaymentForm);
  const [viewId, setViewId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const latestRequest = useRef(0);
  const paymentPanel = useRef(null);

  const writable = canWrite(role);

  const loadInvoices = useCallback(async () => {
    const requestId = ++latestRequest.current;
    try {
      const response = await api.get("/invoices", {
        params: {
          page,
          pageSize: PAGE_SIZE,
          status: statusFilter || undefined,
          search: debouncedSearch || undefined
        }
      });
      if (requestId !== latestRequest.current) return;
      setInvoices(response.data.invoices);
      setPagination(response.data.pagination);
    } catch (err) {
      if (requestId === latestRequest.current) {
        setError(errorMessage(err, "Could not load invoices"));
      }
    }
  }, [page, statusFilter, debouncedSearch]);

  // Invoices that can still receive a payment (not paginated: it feeds a dropdown).
  const loadPayable = useCallback(async () => {
    if (!writable) return;
    try {
      const response = await api.get("/invoices", {
        params: { status: "open", pageSize: 100 }
      });
      setPayable(response.data.invoices);
    } catch (err) {
      setError(errorMessage(err, "Could not load unpaid invoices"));
    }
  }, [writable]);

  const loadCustomers = useCallback(async () => {
    if (!writable) return;
    try {
      const response = await api.get("/customers/options");
      setCustomers(response.data.customers);
    } catch (err) {
      setError(errorMessage(err, "Could not load customers"));
    }
  }, [writable]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  useEffect(() => {
    loadPayable();
    loadCustomers();
  }, [loadPayable, loadCustomers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const refreshAll = useCallback(() => Promise.all([loadInvoices(), loadPayable()]), [loadInvoices, loadPayable]);

  const selectedInvoice = useMemo(
    () => payable.find((invoice) => String(invoice.id) === paymentForm.invoice_id),
    [payable, paymentForm.invoice_id]
  );

  const invoiceTotal = invoiceForm.items.reduce(
    (sum, item) => sum + Math.round(lineAmount(item.quantity, item.unit_price) * 100),
    0
  ) / 100;

  function updateItem(key, field, value) {
    setInvoiceForm({
      ...invoiceForm,
      items: invoiceForm.items.map((item) => (item.key === key ? { ...item, [field]: value } : item))
    });
  }

  function addItem() {
    setInvoiceForm({ ...invoiceForm, items: [...invoiceForm.items, newItem()] });
  }

  function removeItem(key) {
    if (invoiceForm.items.length === 1) return;
    setInvoiceForm({ ...invoiceForm, items: invoiceForm.items.filter((item) => item.key !== key) });
  }

  async function createInvoice(event) {
    event.preventDefault();
    setSavingInvoice(true);
    setError("");
    setMessage("");

    try {
      await api.post("/invoices", {
        customer_id: Number(invoiceForm.customer_id),
        invoice_number: invoiceForm.invoice_number,
        issue_date: invoiceForm.issue_date,
        due_date: invoiceForm.due_date,
        notes: invoiceForm.notes,
        items: invoiceForm.items.map((item) => ({
          description: item.description,
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price)
        }))
      });
      setInvoiceForm(emptyInvoiceForm());
      setMessage("Invoice created.");
      setPage(1);
      await refreshAll();
    } catch (err) {
      setError(errorMessage(err, "Could not create invoice"));
    } finally {
      setSavingInvoice(false);
    }
  }

  async function recordPayment(event) {
    event.preventDefault();
    setSavingPayment(true);
    setError("");
    setMessage("");

    try {
      await api.post("/payments", {
        ...paymentForm,
        invoice_id: Number(paymentForm.invoice_id),
        amount_paid: Number(paymentForm.amount_paid)
      });
      setPaymentForm(emptyPaymentForm());
      setMessage("Payment recorded.");
      await refreshAll();
    } catch (err) {
      setError(errorMessage(err, "Could not record payment"));
    } finally {
      setSavingPayment(false);
    }
  }

  function startPayment(invoice) {
    setPaymentForm({
      ...emptyPaymentForm(),
      invoice_id: String(invoice.id),
      amount_paid: String(invoice.balance_due)
    });
    paymentPanel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const closeDetail = useCallback(() => setViewId(null), []);

  const handleChanged = useCallback(
    (text) => {
      setMessage(text);
      refreshAll();
    },
    [refreshAll]
  );

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Invoices</h1>
          <p>Create invoices, track balances, and record payments.</p>
        </div>
        <button className="secondary-button" onClick={refreshAll} type="button">
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error ? <div className="alert error">{error}</div> : null}
      {message ? <div className="alert success">{message}</div> : null}
      {!writable ? (
        <div className="alert info">Your account is read-only. Ask an admin if you need to create invoices or record payments.</div>
      ) : null}

      {writable ? (
        <section className="split-grid">
          <form className="panel form-grid" onSubmit={createInvoice}>
            <div className="panel-header">
              <h2>New invoice</h2>
            </div>

            <label>
              Customer
              <select
                value={invoiceForm.customer_id}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, customer_id: event.target.value })}
                required
              >
                <option value="">Select customer</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Invoice number
              <input
                value={invoiceForm.invoice_number}
                maxLength={40}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, invoice_number: event.target.value })}
                placeholder="Auto-generated if blank"
              />
            </label>

            <div className="two-col">
              <label>
                Issue date
                <input
                  type="date"
                  value={invoiceForm.issue_date}
                  onChange={(event) => setInvoiceForm({ ...invoiceForm, issue_date: event.target.value })}
                  required
                />
              </label>
              <label>
                Due date
                <input
                  type="date"
                  min={invoiceForm.issue_date}
                  value={invoiceForm.due_date}
                  onChange={(event) => setInvoiceForm({ ...invoiceForm, due_date: event.target.value })}
                  required
                />
              </label>
            </div>

            <div className="line-items">
              <div className="line-items-header">
                <span>Line items</span>
                <button className="ghost-button" type="button" onClick={addItem}>
                  <Plus size={15} />
                  Add item
                </button>
              </div>

              {invoiceForm.items.map((item) => (
                <div className="line-item" key={item.key}>
                  <input
                    value={item.description}
                    onChange={(event) => updateItem(item.key, "description", event.target.value)}
                    placeholder="Description"
                    aria-label="Item description"
                    required
                  />
                  <input
                    min="0.01"
                    step="0.01"
                    type="number"
                    value={item.quantity}
                    onChange={(event) => updateItem(item.key, "quantity", event.target.value)}
                    aria-label="Quantity"
                    required
                  />
                  <input
                    min="0.01"
                    step="0.01"
                    type="number"
                    value={item.unit_price}
                    onChange={(event) => updateItem(item.key, "unit_price", event.target.value)}
                    placeholder="Price"
                    aria-label="Unit price"
                    required
                  />
                  <button
                    className="icon-button danger"
                    type="button"
                    onClick={() => removeItem(item.key)}
                    title="Remove line item"
                    aria-label="Remove line item"
                    disabled={invoiceForm.items.length === 1}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div className="total-row">
              <span>Invoice total</span>
              <strong>{currency.format(invoiceTotal)}</strong>
            </div>

            <label>
              Notes
              <textarea
                value={invoiceForm.notes}
                onChange={(event) => setInvoiceForm({ ...invoiceForm, notes: event.target.value })}
              />
            </label>

            <button className="primary-button" disabled={savingInvoice} type="submit">
              <Plus size={16} />
              {savingInvoice ? "Creating..." : "Create invoice"}
            </button>
          </form>

          <form className="panel form-grid" onSubmit={recordPayment} ref={paymentPanel}>
            <div className="panel-header">
              <h2>Record payment</h2>
            </div>

            <label>
              Invoice
              <select
                value={paymentForm.invoice_id}
                onChange={(event) => setPaymentForm({ ...paymentForm, invoice_id: event.target.value, amount_paid: "" })}
                required
              >
                <option value="">Select invoice</option>
                {payable.map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.invoice_number} - {invoice.customer_name}
                  </option>
                ))}
              </select>
            </label>

            {selectedInvoice ? (
              <div className="balance-note">
                <span>Balance due: {currency.format(selectedInvoice.balance_due || 0)}</span>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => setPaymentForm({ ...paymentForm, amount_paid: String(selectedInvoice.balance_due) })}
                >
                  Pay full balance
                </button>
              </div>
            ) : null}

            <label>
              Amount
              <input
                min="0.01"
                step="0.01"
                max={selectedInvoice ? selectedInvoice.balance_due : undefined}
                type="number"
                value={paymentForm.amount_paid}
                onChange={(event) => setPaymentForm({ ...paymentForm, amount_paid: event.target.value })}
                required
              />
            </label>

            <label>
              Payment date
              <input
                type="date"
                value={paymentForm.payment_date}
                onChange={(event) => setPaymentForm({ ...paymentForm, payment_date: event.target.value })}
                required
              />
            </label>

            <label>
              Method
              <select
                value={paymentForm.payment_method}
                onChange={(event) => setPaymentForm({ ...paymentForm, payment_method: event.target.value })}
              >
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="card">Card</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label>
              Reference number
              <input
                value={paymentForm.reference_no}
                maxLength={80}
                onChange={(event) => setPaymentForm({ ...paymentForm, reference_no: event.target.value })}
              />
            </label>

            <button className="primary-button" disabled={savingPayment} type="submit">
              <CreditCard size={16} />
              {savingPayment ? "Saving..." : "Record payment"}
            </button>
          </form>
        </section>
      ) : null}

      <section className="panel">
        <div className="panel-header">
          <h2>Invoice list</h2>
          <div className="toolbar">
            <label className="search-input">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                placeholder="Search number or customer"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search invoices"
              />
            </label>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              {STATUS_FILTERS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Customer</th>
                <th>Due date</th>
                <th>Status</th>
                <th className="num">Total</th>
                <th className="num">Paid</th>
                <th className="num">Balance</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => {
                const isOpen = ["sent", "partial", "overdue"].includes(invoice.status);
                return (
                  <tr key={invoice.id}>
                    <td>{invoice.invoice_number}</td>
                    <td>{invoice.customer_name}</td>
                    <td>{formatDate(invoice.due_date)}</td>
                    <td>
                      <span className={`status-badge ${invoice.status}`}>{invoice.status}</span>
                    </td>
                    <td className="num">{currency.format(invoice.total_amount || 0)}</td>
                    <td className="num">{currency.format(invoice.total_paid || 0)}</td>
                    <td className="num">{currency.format(invoice.status === "void" ? 0 : invoice.balance_due || 0)}</td>
                    <td className="actions">
                      <button
                        className="icon-button"
                        type="button"
                        onClick={() => setViewId(invoice.id)}
                        title="View details"
                        aria-label={`View ${invoice.invoice_number}`}
                      >
                        <Eye size={15} />
                      </button>
                      {writable && isOpen ? (
                        <button
                          className="icon-button"
                          type="button"
                          onClick={() => startPayment(invoice)}
                          title="Record payment"
                          aria-label={`Record payment for ${invoice.invoice_number}`}
                        >
                          <CreditCard size={15} />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pagination && pagination.total === 0 ? (
            <p className="empty">
              {debouncedSearch || statusFilter ? "No invoices match these filters." : "No invoices yet. Create your first one above."}
            </p>
          ) : null}
        </div>

        <Pagination pagination={pagination} onChange={setPage} />
      </section>

      {viewId ? (
        <InvoiceDetail
          invoiceId={viewId}
          canEdit={writable}
          onClose={closeDetail}
          onChanged={handleChanged}
        />
      ) : null}
    </div>
  );
}

export default Invoices;
