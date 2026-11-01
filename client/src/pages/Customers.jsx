import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import Pagination from "../components/Pagination";
import api, { errorMessage } from "../services/api";
import { canWrite, currency, isAdmin } from "../utils/format";

const emptyForm = { name: "", email: "", phone: "", address: "" };
const PAGE_SIZE = 8;

function Customers({ role }) {
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const latestRequest = useRef(0);

  const writable = canWrite(role);

  const loadCustomers = useCallback(async () => {
    const requestId = ++latestRequest.current;
    try {
      const response = await api.get("/customers", {
        params: { page, pageSize: PAGE_SIZE, search: debouncedSearch }
      });
      // Ignore answers to older requests (fast typing, quick paging).
      if (requestId !== latestRequest.current) return;
      setCustomers(response.data.customers);
      setPagination(response.data.pagination);
    } catch (err) {
      if (requestId === latestRequest.current) {
        setError(errorMessage(err, "Could not load customers"));
      }
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  function startEdit(customer) {
    setEditingId(customer.id);
    setForm({
      name: customer.name || "",
      email: customer.email || "",
      phone: customer.phone || "",
      address: customer.address || ""
    });
    setMessage("");
    setError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (editingId) {
        await api.put(`/customers/${editingId}`, form);
        setMessage("Customer updated.");
      } else {
        await api.post("/customers", form);
        setMessage("Customer added.");
      }
      cancelEdit();
      await loadCustomers();
    } catch (err) {
      setError(errorMessage(err, "Could not save customer"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(customer) {
    if (!window.confirm(`Delete ${customer.name}? This cannot be undone.`)) return;
    setError("");
    setMessage("");

    try {
      await api.delete(`/customers/${customer.id}`);
      setMessage("Customer deleted.");
      if (customers.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await loadCustomers();
      }
    } catch (err) {
      setError(errorMessage(err, "Could not delete customer"));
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
      {message ? <div className="alert success">{message}</div> : null}

      <section className={writable ? "split-grid" : "single-grid"}>
        {writable ? (
          <form className="panel form-grid" onSubmit={handleSubmit}>
            <div className="panel-header">
              <h2>{editingId ? "Edit customer" : "New customer"}</h2>
              {editingId ? (
                <button className="ghost-button" type="button" onClick={cancelEdit}>
                  <X size={15} />
                  Cancel
                </button>
              ) : null}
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
                minLength={6}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
              />
            </label>

            <label>
              Address
              <textarea
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
              />
            </label>

            <button className="primary-button" disabled={saving} type="submit">
              <Plus size={16} />
              {saving ? "Saving..." : editingId ? "Save changes" : "Add customer"}
            </button>
          </form>
        ) : null}

        <div className="panel">
          <div className="panel-header">
            <h2>Customer list</h2>
            <label className="search-input">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                placeholder="Search name, email or phone"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search customers"
              />
            </label>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th className="num">Invoices</th>
                  <th className="num">Invoiced</th>
                  {writable ? <th aria-label="Actions" /> : null}
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td>{customer.name}</td>
                    <td>{customer.email || "-"}</td>
                    <td>{customer.phone || "-"}</td>
                    <td className="num">{customer.invoice_count}</td>
                    <td className="num">{currency.format(customer.total_invoiced || 0)}</td>
                    {writable ? (
                      <td className="actions">
                        <button
                          className="icon-button"
                          type="button"
                          onClick={() => startEdit(customer)}
                          title="Edit customer"
                          aria-label={`Edit ${customer.name}`}
                        >
                          <Pencil size={15} />
                        </button>
                        {isAdmin(role) ? (
                          <button
                            className="icon-button danger"
                            type="button"
                            onClick={() => handleDelete(customer)}
                            title="Delete customer"
                            aria-label={`Delete ${customer.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
            {pagination && pagination.total === 0 ? (
              <p className="empty">
                {debouncedSearch ? "No customers match your search." : "No customers yet. Add your first one."}
              </p>
            ) : null}
          </div>

          <Pagination pagination={pagination} onChange={setPage} />
        </div>
      </section>
    </div>
  );
}

export default Customers;
