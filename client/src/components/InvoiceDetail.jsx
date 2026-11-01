import { Ban, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import api, { errorMessage } from "../services/api";
import { currency, formatDate, labelize } from "../utils/format";

function InvoiceDetail({ invoiceId, canEdit, onClose, onChanged }) {
  const [invoice, setInvoice] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const closeRef = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .get(`/invoices/${invoiceId}`)
      .then((response) => active && setInvoice(response.data.invoice))
      .catch((err) => active && setError(errorMessage(err, "Could not load invoice")));
    return () => {
      active = false;
    };
  }, [invoiceId]);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const canVoid =
    canEdit &&
    invoice &&
    invoice.status !== "void" &&
    invoice.status !== "paid" &&
    invoice.payments.length === 0;

  async function handleVoid() {
    if (!window.confirm(`Void invoice ${invoice.invoice_number}? This cannot be undone.`)) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.patch(`/invoices/${invoiceId}/void`);
      onChanged("Invoice voided.");
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Could not void invoice"));
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Invoice details">
        <div className="modal-header">
          <div>
            <h2>{invoice ? invoice.invoice_number : "Invoice"}</h2>
            {invoice ? (
              <span className={`status-badge ${invoice.status}`}>{invoice.status}</span>
            ) : null}
          </div>
          <button className="icon-button" type="button" onClick={onClose} ref={closeRef} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {error ? <div className="alert error">{error}</div> : null}
        {!invoice && !error ? <div className="loading">Loading invoice...</div> : null}

        {invoice ? (
          <>
            <dl className="detail-grid">
              <div>
                <dt>Customer</dt>
                <dd>{invoice.customer_name}</dd>
                {invoice.customer_email ? <dd className="muted">{invoice.customer_email}</dd> : null}
              </div>
              <div>
                <dt>Issued</dt>
                <dd>{formatDate(invoice.issue_date)}</dd>
              </div>
              <div>
                <dt>Due</dt>
                <dd>{formatDate(invoice.due_date)}</dd>
              </div>
            </dl>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="num">Qty</th>
                    <th className="num">Price</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.description}</td>
                      <td className="num">{Number(item.quantity)}</td>
                      <td className="num">{currency.format(item.unit_price)}</td>
                      <td className="num">{currency.format(item.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="totals">
              <div>
                <span>Total</span>
                <strong>{currency.format(invoice.total_amount)}</strong>
              </div>
              <div>
                <span>Paid</span>
                <strong>{currency.format(invoice.total_paid)}</strong>
              </div>
              <div className="due">
                <span>Balance due</span>
                <strong>{currency.format(invoice.balance_due)}</strong>
              </div>
            </div>

            <h3>Payments</h3>
            {invoice.payments.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th className="num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.payments.map((payment) => (
                      <tr key={payment.id}>
                        <td>{formatDate(payment.payment_date)}</td>
                        <td>{labelize(payment.payment_method)}</td>
                        <td>{payment.reference_no || "-"}</td>
                        <td className="num">{currency.format(payment.amount_paid)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="empty">No payments recorded yet.</p>
            )}

            {invoice.notes ? <p className="notes">{invoice.notes}</p> : null}

            {canVoid ? (
              <div className="modal-actions">
                <button className="danger-button" type="button" onClick={handleVoid} disabled={busy}>
                  <Ban size={16} />
                  {busy ? "Voiding..." : "Void invoice"}
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

export default InvoiceDetail;
