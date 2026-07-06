import {
  AlertCircle,
  Banknote,
  CircleDollarSign,
  FileClock
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import StatCard from "../components/StatCard";
import api from "../services/api";

const statusColors = {
  paid: "#16a34a",
  partial: "#2563eb",
  sent: "#f59e0b",
  overdue: "#dc2626",
  void: "#64748b"
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

function Dashboard() {
  const [data, setData] = useState({
    summary: null,
    revenueTrend: [],
    statusBreakdown: [],
    topCustomers: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const [summary, revenueTrend, statusBreakdown, topCustomers] =
        await Promise.all([
          api.get("/analytics/summary"),
          api.get("/analytics/revenue-trend"),
          api.get("/analytics/status-breakdown"),
          api.get("/analytics/top-customers")
        ]);

      setData({
        summary: summary.data.summary,
        revenueTrend: revenueTrend.data.revenueTrend,
        statusBreakdown: statusBreakdown.data.statusBreakdown,
        topCustomers: topCustomers.data.topCustomers
      });
    } catch (err) {
      setError(err.response?.data?.message || "Could not load dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const summary = data.summary || {};

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Revenue, outstanding balances, and invoice health.</p>
        </div>
        <button className="secondary-button" onClick={loadDashboard} type="button">
          Refresh
        </button>
      </div>

      {error ? <div className="alert error">{error}</div> : null}
      {loading ? <div className="loading">Loading dashboard...</div> : null}

      <section className="stat-grid">
        <StatCard
          icon={CircleDollarSign}
          label="Total Invoiced"
          value={currency.format(summary.total_invoiced || 0)}
          helper={`${summary.invoice_count || 0} invoices`}
        />
        <StatCard
          icon={Banknote}
          label="Collected"
          value={currency.format(summary.revenue_collected || 0)}
          helper={`${summary.collection_rate || 0}% collection rate`}
        />
        <StatCard
          icon={FileClock}
          label="Outstanding"
          value={currency.format(summary.outstanding_due || 0)}
          helper="Pending customer balance"
        />
        <StatCard
          icon={AlertCircle}
          label="Overdue"
          value={currency.format(summary.overdue_amount || 0)}
          helper={`${summary.overdue_count || 0} overdue invoices`}
        />
      </section>

      <section className="dashboard-grid">
        <div className="panel">
          <div className="panel-header">
            <h2>Revenue Trend</h2>
          </div>
          <div className="chart-box">
            <ResponsiveContainer>
              <AreaChart data={data.revenueTrend}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip formatter={(value) => currency.format(value)} />
                <Area
                  dataKey="revenue"
                  fill="url(#revenueFill)"
                  stroke="#2563eb"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2>Status Breakdown</h2>
          </div>
          <div className="chart-box">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={data.statusBreakdown}
                  dataKey="count"
                  nameKey="status"
                  outerRadius={88}
                  label
                >
                  {data.statusBreakdown.map((item) => (
                    <Cell
                      key={item.status}
                      fill={statusColors[item.status] || "#475569"}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel wide">
          <div className="panel-header">
            <h2>Top Customers</h2>
          </div>
          <div className="chart-box">
            <ResponsiveContainer>
              <BarChart data={data.topCustomers}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="customer_name" />
                <YAxis />
                <Tooltip formatter={(value) => currency.format(value)} />
                <Bar dataKey="total_invoiced" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;

