import { LockKeyhole } from "lucide-react";
import { useState } from "react";
import api from "../services/api";

function Login({ onLogin }) {
  const [form, setForm] = useState({
    email: "admin@example.com",
    password: "admin123"
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", form);
      onLogin(response.data);
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-screen">
      <section className="login-panel">
        <div className="login-header">
          <div className="brand-mark">IA</div>
          <div>
            <h1>Invoice Analytics</h1>
            <p>Sign in to manage invoices and revenue insights.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="form-grid">
          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm({ ...form, email: event.target.value })
              }
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(event) =>
                setForm({ ...form, password: event.target.value })
              }
              required
            />
          </label>

          {error ? <div className="alert error">{error}</div> : null}

          <button className="primary-button" disabled={loading} type="submit">
            <LockKeyhole size={16} />
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}

export default Login;

