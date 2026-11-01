import { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import api, { setAuthToken, setUnauthorizedHandler } from "./services/api";
import Customers from "./pages/Customers";
import Dashboard from "./pages/Dashboard";
import Invoices from "./pages/Invoices";
import Login from "./pages/Login";

function readStoredAuth() {
  try {
    const token = localStorage.getItem("invoice_token");
    const user = JSON.parse(localStorage.getItem("invoice_user") || "null");
    if (token && user) {
      // Attach the token immediately. Doing this in an effect is too late:
      // child pages fire their first requests before a parent effect runs,
      // which made a page refresh fail with "token is required".
      setAuthToken(token);
      return { token, user };
    }
  } catch (_error) {
    // fall through to signed-out state
  }
  return { token: null, user: null };
}

function App() {
  const [auth, setAuth] = useState(readStoredAuth);

  const authActions = useMemo(
    () => ({
      login(data) {
        localStorage.setItem("invoice_token", data.token);
        localStorage.setItem("invoice_user", JSON.stringify(data.user));
        setAuthToken(data.token);
        setAuth({ token: data.token, user: data.user });
      },
      logout() {
        localStorage.removeItem("invoice_token");
        localStorage.removeItem("invoice_user");
        setAuthToken(null);
        setAuth({ token: null, user: null });
      }
    }),
    []
  );

  useEffect(() => {
    setUnauthorizedHandler(authActions.logout);
    return () => setUnauthorizedHandler(null);
  }, [authActions]);

  // Keep the stored profile in sync (e.g. if an admin changed this user's role).
  useEffect(() => {
    if (!auth.token) return;
    api
      .get("/auth/me")
      .then((response) => {
        localStorage.setItem("invoice_user", JSON.stringify(response.data.user));
        setAuth((current) => ({ ...current, user: response.data.user }));
      })
      .catch(() => {});
  }, [auth.token]);

  if (!auth.token) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={authActions.login} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const role = auth.user?.role;

  return (
    <Layout user={auth.user} onLogout={authActions.logout}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/customers" element={<Customers role={role} />} />
        <Route path="/invoices" element={<Invoices role={role} />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;
