import { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import api, { setAuthToken } from "./services/api";
import Customers from "./pages/Customers";
import Dashboard from "./pages/Dashboard";
import Invoices from "./pages/Invoices";
import Login from "./pages/Login";

function App() {
  const [auth, setAuth] = useState(() => {
    const token = localStorage.getItem("invoice_token");
    const user = localStorage.getItem("invoice_user");
    return {
      token,
      user: user ? JSON.parse(user) : null
    };
  });

  useEffect(() => {
    setAuthToken(auth.token);
  }, [auth.token]);

  const authActions = useMemo(
    () => ({
      login(data) {
        localStorage.setItem("invoice_token", data.token);
        localStorage.setItem("invoice_user", JSON.stringify(data.user));
        setAuth({ token: data.token, user: data.user });
      },
      logout() {
        localStorage.removeItem("invoice_token");
        localStorage.removeItem("invoice_user");
        setAuth({ token: null, user: null });
      }
    }),
    []
  );

  if (!auth.token) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={authActions.login} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Layout user={auth.user} onLogout={authActions.logout}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/invoices" element={<Invoices />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;
