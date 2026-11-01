import { BarChart3, FileText, LogOut, Users } from "lucide-react";
import { NavLink } from "react-router-dom";

function Layout({ children, user, onLogout }) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">IA</div>
          <div>
            <strong>Invoice Analytics</strong>
            <span>Management System</span>
          </div>
        </div>

        <nav className="nav" aria-label="Main">
          <NavLink to="/" end>
            <BarChart3 size={18} />
            Dashboard
          </NavLink>
          <NavLink to="/invoices">
            <FileText size={18} />
            Invoices
          </NavLink>
          <NavLink to="/customers">
            <Users size={18} />
            Customers
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span>{user?.name || "User"}</span>
            <small>{user?.role || "viewer"}</small>
          </div>
          <button className="icon-text-button" type="button" onClick={onLogout}>
            <LogOut size={16} />
            Log out
          </button>
        </div>
      </aside>

      <main className="main">{children}</main>
    </div>
  );
}

export default Layout;
