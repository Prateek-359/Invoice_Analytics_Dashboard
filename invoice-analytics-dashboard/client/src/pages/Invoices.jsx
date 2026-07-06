import { CreditCard, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import api from "../services/api";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

const today = new Date().toISOString().slice(0, 10);

function emptyInvoiceForm() {
  return {
    customer_id: "",
    invoice_number: "",
    issue_date: today,
    due_date: today,
    notes: "",
    items: [{ description: "", quantity: 1, unit_price: 1000 }]
  };
}

function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [invoiceForm, setInvoiceForm] = useState(emptyInvoiceForm);
  const [paymentForm, setPaymentForm] = useState({
    invoice_id: "",
    amount_paid: "",
    payment_date: today,
    payment_method: "upi",
    reference_no: ""
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);

  async function loadData() {
    const [invoiceResponse, customerResponse] = await Promise.all([
      api.get("/invoices"),
      api.get("/customers")
    ]);

    setInvoices(invoiceResponse.data.invoices);
    setCustomers(customerResponse.data.customers);
  }

  useEffect(() => {
    loadData().catch((err) =>
      setError(err.response?.data?.message || "Could not load invoice data")
    );
  }, []);

  const selectedInvoice = useMemo(
    () => invoices.find((invoice) => String(invoice.id) === paymentForm.invoice_id),
    [invoices, paymentForm.invoice_id]
  );

  const invoiceTotal = invoiceForm.items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0),
    0
  );

  function updateItem(index, field, value) {
    const items = invoiceForm.items.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [field]: value } : item
    );
    setInvoiceForm({ ...invoiceForm, items });
  }

  function addItem() {
    setInvoiceForm({
      ...invoiceForm,
      items: [
        ...invoiceForm.items,
        { description: "", quantity: 1, unit_price: 1000 }
      ]
    });
  }

  function removeItem(index) {
    const items = invoiceForm.items.filter((_item, itemIndex) => itemIndex !== index);
    setInvoiceForm({ ...invoiceForm, items: items.length ? items : invoiceForm.items });
  }

  async function createInvoice(event) {
    event.preventDefault();
    setSavingInvoice(true);
    setError("");
    setMessage("");

    try {
      await api.post("/invoices", {
        ...invoiceForm,
        customer_id: Number(invoiceForm.customer_id),
        items: invoiceForm.items.map((item) => ({
          description: item.description,
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price)
        }))
      });
      setInvoiceForm(emptyInvoiceForm());
      setMessage("Invoice created successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Could not create invoice");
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
      setPaymentForm({
        invoice_id: "",
        amount_paid: "",
        payment_date: today,
        payment_method: "upi",
        reference_no: ""
      });
      setMessage("Payment recorded successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Could not record payment");
    } finally {
      setSavingPayment(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Invoices</h1>
          <p>Create invoices, track balances, and record payments.</p>
        </div>
        <button className="secondary-button" onClick={loadData} type="button">
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error ? <div className="alert error">{error}</div> : null}
      {message ? <div className="alert success">{message}</div> : null}

      <section className="split-grid">
        <form className="panel form-grid" onSubmit={createInvoice}>
          <div className="panel-header">
            <h2>New Invoice</h2>
          </div>

          <label>
            Customer
            <select
              value={invoiceForm.customer_id}
              onChange={(event) =>
                setInvoiceForm({ ...invoiceForm, customer_id: event.target.value })
              }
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
            Invoice Number
            <input
              value={invoiceForm.invoice_number}
              onChange={(event) =>
                setInvoiceForm({
                  ...invoiceForm,
                  invoice_number: event.target.value
                })
              }
              placeholder="Auto-generated if blank"
            />
          </label>

          <div className="two-col">
            <label>
              Issue Date
              <input
                type="date"
                value={invoiceForm.issue_date}
                onChange={(event) =>
                  setInvoiceForm({ ...invoiceForm, issue_date: event.target.value })
                }
                required
              />
            </label>
            <label>
              Due Date
              <input
                type="date"
                value={invoiceForm.due_date}
                onChange={(event) =>
                  setInvoiceForm({ ...invoiceForm, due_date: event.target.value })
                }
                required
              />
            </label>
          </div>

          <div className="line-items">
            <div className="line-items-header">
              <span>Line Items</span>
              <button className="ghost-button" type="button" onClick={addItem}>
                <Plus size={15} />
                Add
              </button>
            </div>

            {invoiceForm.items.map((item, index) => (
              <div className="line-item" key={`${index}-${item.description}`}>
                <input
                  value={item.description}
                  onChange={(event) =>
                    updateItem(index, "description", event.target.value)
                  }
                  placeholder="Description"
                  required
                />
                <input
                  min="1"
                  type="number"
                  value={item.quantity}
                  onChange={(event) => updateItem(index, "quantity", event.target.value)}
                  required
                />
                <input
                  min="1"
                  type="number"
                  value={item.unit_price}
                  onChange={(event) =>
                    updateItem(index, "unit_price", event.target.value)
                  }
                  required
                />
                <button
                  className="icon-button danger"
                  type="button"
                  onClick={() => removeItem(index)}
                  title="Remove line item"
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
              onChange={(event) =>
                setInvoiceForm({ ...invoiceForm, notes: event.target.value })
              }
            />
          </label>

          <button className="primary-button" disabled={savingInvoice} type="submit">
            <Plus size={16} />
            {savingInvoice ? "Creating..." : "Create invoice"}
          </button>
        </form>

        <form className="panel form-grid" onSubmit={recordPayment}>
          <div className="panel-header">
            <h2>Record Payment</h2>
          </div>

          <label>
            Invoice
            <select
              value={paymentForm.invoice_id}
              onChange={(event) =>
                setPaymentForm({ ...paymentForm, invoice_id: event.target.value })
              }
              required
            >
              <option value="">Select invoice</option>
              {invoices
                .filter((invoice) => invoice.status !== "paid" && invoice.status !== "void")
                .map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.invoice_number} - {invoice.customer_name}
                  </option>
                ))}
            </select>
          </label>

          {selectedInvoice ? (
            <div className="balance-note">
              Balance due: {currency.format(selectedInvoice.balance_due || 0)}
            </div>
          ) : null}

          <label>
            Amount
            <input
              min="1"
              type="number"
              value={paymentForm.amount_paid}
              onChange={(event) =>
                setPaymentForm({ ...paymentForm, amount_paid: event.target.value })
              }
              required
            />
          </label>

          <label>
            Payment Date
            <input
              type="date"
              value={paymentForm.payment_date}
              onChange={(event) =>
                setPaymentForm({ ...paymentForm, payment_date: event.target.value })
              }
              required
            />
          </label>

          <label>
            Method
            <select
              value={paymentForm.payment_method}
              onChange={(event) =>
                setPaymentForm({
                  ...paymentForm,
                  payment_method: event.target.value
                })
              }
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
            Reference Number
            <input
              value={paymentForm.reference_no}
              onChange={(event) =>
                setPaymentForm({
                  ...paymentForm,
                  reference_no: event.target.value
                })
              }
            />
          </label>

          <button className="primary-button" disabled={savingPayment} type="submit">
            <CreditCard size={16} />
            {savingPayment ? "Saving..." : "Record payment"}
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Invoice List</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Customer</th>
                <th>Due Date</th>
                <th>Status</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td>{invoice.invoice_number}</td>
                  <td>{invoice.customer_name}</td>
                  <td>{String(invoice.due_date).slice(0, 10)}</td>
                  <td>
                    <span className={`status-badge ${invoice.status}`}>
                      {invoice.status}
                    </span>
                  </td>
                  <td>{currency.format(invoice.total_amount || 0)}</td>
                  <td>{currency.format(invoice.total_paid || 0)}</td>
                  <td>{currency.format(invoice.balance_due || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default Invoices;

