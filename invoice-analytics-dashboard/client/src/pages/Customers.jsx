import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import api from "../services/api";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: ""
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadCustomers() {
    const response = await api.get("/customers");
    setCustomers(response.data.customers);
  }

  useEffect(() => {
    loadCustomers().catch((err) =>
      setError(err.response?.data?.message || "Could not load customers")
    );
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      await api.post("/customers", form);
      setForm({ name: "", email: "", phone: "", address: "" });
      await loadCustomers();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save customer");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Customers</h1>
          <p>Manage customer profiles linked to invoices.</p>
        </div>
      </div>

      {error ? <div className="alert error">{error}</div> : null}

      <section className="split-grid">
        <form className="panel form-grid" onSubmit={handleSubmit}>
          <div className="panel-header">
            <h2>New Customer</h2>
          </div>

          <label>
            Name
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              required
            />
          </label>

          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </label>

          <label>
            Phone
            <input
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
            />
          </label>

          <label>
            Address
            <textarea
              value={form.address}
              onChange={(event) =>
                setForm({ ...form, address: event.target.value })
              }
            />
          </label>

          <button className="primary-button" disabled={loading} type="submit">
            <Plus size={16} />
            {loading ? "Saving..." : "Add customer"}
          </button>
        </form>

        <div className="panel">
          <div className="panel-header">
            <h2>Customer List</h2>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Invoices</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td>{customer.name}</td>
                    <td>{customer.email || "-"}</td>
                    <td>{customer.phone || "-"}</td>
                    <td>{customer.invoice_count}</td>
                    <td>{currency.format(customer.total_invoiced || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Customers;

