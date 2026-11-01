import { AlertCircle, Banknote, CircleDollarSign, FileClock, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import StatCard from "../components/StatCard";
import api, { errorMessage } from "../services/api";
import { compactNumber, currency, formatMonth } from "../utils/format";

const statusColors = {
  paid: "#1f7a4d",
  partial: "#2b5fa8",
  sent: "#b7791f",
  overdue: "#b42318",
  void: "#5b6670"
};

function Dashboard() {
  const [data, setData] = useState({
    summary: null,
    revenueTrend: [],
    statusBreakdown: [],
    topCustomers: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [summary, revenueTrend, statusBreakdown, topCustomers] = await Promise.all([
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
      setError(errorMessage(err, "Could not load dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const summary = data.summary;
  const money = (value) => (summary ? currency.format(value || 0) : "-");
  const hasRevenue = data.revenueTrend.some((point) => point.revenue > 0);
  const unpaidCount = summary ? summary.invoice_count - summary.paid_count : 0;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Revenue, outstanding balances, and invoice health.</p>
        </div>
        <button className="secondary-button" onClick={loadDashboard} type="button" disabled={loading}>
          <RefreshCw size={16} />
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error ? <div className="alert error">{error}</div> : null}

      <section className="stat-grid" aria-busy={loading}>
        <StatCard
          icon={CircleDollarSign}
          label="Total invoiced"
          value={money(summary?.total_invoiced)}
          helper={summary ? `${summary.invoice_count} invoices` : ""}
        />
        <StatCard
          icon={Banknote}
          label="Collected"
          value={money(summary?.revenue_collected)}
          helper={summary ? `${summary.collection_rate}% collection rate` : ""}
        />
        <StatCard
          icon={FileClock}
          label="Outstanding"
          value={money(summary?.outstanding_due)}
          helper={summary ? `${unpaidCount} unpaid invoices` : ""}
        />
        <StatCard
          icon={AlertCircle}
          label="Overdue"
          value={money(summary?.overdue_amount)}
          helper={summary ? `${summary.overdue_count} overdue invoices` : ""}
          tone={summary?.overdue_count > 0 ? "danger" : undefined}
        />
      </section>

      <section className="dashboard-grid">
        <div className="panel">
          <div className="panel-header">
            <h2>Revenue collected, last 12 months</h2>
          </div>
          <div className="chart-box">
            {hasRevenue ? (
              <ResponsiveContainer>
                <AreaChart data={data.revenueTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="5%" stopColor="#15614b" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#15614b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#dde3dc" />
                  <XAxis dataKey="month" tickFormatter={formatMonth} tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => compactNumber.format(v)} tick={{ fontSize: 12 }} width={48} />
                  <Tooltip
                    formatter={(value) => [currency.format(value), "Collected"]}
                    labelFormatter={formatMonth}
                  />
                  <Area dataKey="revenue" fill="url(#revenueFill)" stroke="#15614b" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="empty">{loading ? "Loading..." : "No payments recorded yet."}</p>
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2>Invoices by status</h2>
          </div>
          <div className="chart-box">
            {data.statusBreakdown.length ? (
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={data.statusBreakdown}
                    dataKey="count"
                    nameKey="status"
                    innerRadius={48}
                    outerRadius={88}
                    paddingAngle={2}
                    label
                  >
                    {data.statusBreakdown.map((item) => (
                      <Cell key={item.status} fill={statusColors[item.status] || "#475569"} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="empty">{loading ? "Loading..." : "No invoices yet."}</p>
            )}
          </div>
        </div>

        <div className="panel wide">
          <div className="panel-header">
            <h2>Top customers</h2>
          </div>
          <div className="chart-box">
            {data.topCustomers.length ? (
              <ResponsiveContainer>
                <BarChart data={data.topCustomers} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#dde3dc" />
                  <XAxis dataKey="customer_name" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => compactNumber.format(v)} tick={{ fontSize: 12 }} width={48} />
                  <Tooltip formatter={(value) => currency.format(value)} />
                  <Legend />
                  <Bar dataKey="total_invoiced" name="Invoiced" fill="#12392e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="total_paid" name="Collected" fill="#b98a3b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="empty">{loading ? "Loading..." : "No customers with invoices yet."}</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
