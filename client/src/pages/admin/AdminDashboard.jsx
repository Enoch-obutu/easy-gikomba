
import { useEffect, useState } from "react";
import API from "../../services/api";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminHeader from "../../components/admin/AdminHeader";

function StatCard({ title, value, description }) {
  return (
    <div className="admin-stat-card">
      <span>{title}</span>
      <h2>{value}</h2>
      <small>{description}</small>
    </div>
  );
}

function AdminDashboard() {
  const [sales, setSales] = useState(null);
  const [inventory, setInventory] = useState(null);

  const [period, setPeriod] = useState("monthly");
  const [startDate, setStartDate] = useState("2026-11-01");
  const [endDate, setEndDate] = useState("2026-11-30");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load sales report whenever the reporting period changes.
  useEffect(() => {
    const loadSales = async () => {
      if (
        period === "custom" &&
        (!startDate || !endDate || startDate > endDate)
      ) {
        setSales(null);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const params =
          period === "custom"
            ? { period: "custom", startDate, endDate }
            : { period };

        const response = await API.get("/api/reports/sales", {
          params,
        });

        const responseData = response.data.data ?? response.data;
        const summary = responseData.summary ?? responseData;

        setSales(summary);
      } catch (err) {
        console.error("Sales report error:", err);
        setError(
          err.response?.data?.message ||
            "Unable to load sales information."
        );
      } finally {
        setLoading(false);
      }
    };

    loadSales();
  }, [period, startDate, endDate]);

  // Inventory is independent of the selected sales reporting period.
  useEffect(() => {
    const loadInventory = async () => {
      try {
        const response = await API.get("/api/reports/inventory");

        const responseData = response.data.data ?? response.data;
        const summary = responseData.summary ?? responseData;

        setInventory(summary);
      } catch (err) {
        console.error("Inventory report error:", err);
        setError(
          err.response?.data?.message ||
            "Unable to load inventory information."
        );
      }
    };

    loadInventory();
  }, []);

  const money = (amount) =>
    `KES ${Number(amount || 0).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const reportingPeriodLabel = {
    daily: "Today",
    weekly: "This Week",
    monthly: "This Month",
    custom: "Custom Date Range",
  };

  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <AdminHeader />

        <section className="admin-dashboard-content">
          <div className="admin-welcome">
            <div>
              <h1>Dashboard Overview</h1>
              <p>
                Here's how your Easy Gikomba store is performing.
              </p>
            </div>
          </div>

          {/* Reporting period selector */}
          <div className="admin-report-filter">
            <div>
              <h3>Sales Reporting Period</h3>
              <p>
                Select the period you want to analyse.
              </p>
            </div>

            <div className="admin-filter-controls">
              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
              >
                <option value="daily">Today</option>
                <option value="weekly">This Week</option>
                <option value="monthly">This Month</option>
                <option value="custom">Custom Date Range</option>
              </select>

              {period === "custom" && (
                <div className="admin-date-range">
                  <label>
                    Start date
                    <input
                      type="date"
                      value={startDate}
                      onChange={(event) =>
                        setStartDate(event.target.value)
                      }
                    />
                  </label>

                  <label>
                    End date
                    <input
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={(event) =>
                        setEndDate(event.target.value)
                      }
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {period === "custom" &&
            startDate &&
            endDate &&
            startDate > endDate && (
              <p className="dashboard-error">
                The start date cannot be after the end date.
              </p>
            )}

          {loading && (
            <p className="dashboard-message">
              Loading sales information...
            </p>
          )}

          {error && (
            <p className="dashboard-error">
              {error}
            </p>
          )}

          {!loading && !error && sales && (
            <>
              <div className="admin-report-period">
                Showing: <strong>{reportingPeriodLabel[period]}</strong>
                {period === "custom" &&
                  ` (${startDate} to ${endDate})`}
              </div>

              {/* Financial statistics */}
              <div className="admin-stats-grid">
                <StatCard
                  title="Total Revenue"
                  value={money(sales.salesRevenue)}
                  description="Sales revenue for selected period"
                />

                <StatCard
                  title="Gross Profit"
                  value={money(sales.grossProfitOrLoss)}
                  description="Revenue minus cost of goods"
                />

                <StatCard
                  title="Operating Expenses"
                  value={money(sales.totalExpenses)}
                  description="Recorded operating expenses"
                />

                <StatCard
                  title="Net Profit"
                  value={money(sales.netProfitOrLoss)}
                  description="After recorded expenses"
                />

                <StatCard
                  title="Current Stock"
                  value={Number(
                    inventory?.totalStockUnits || 0
                  ).toLocaleString("en-KE")}
                  description="Units currently in inventory"
                />

                <StatCard
                  title="Inventory Value"
                  value={money(inventory?.totalStockValue)}
                  description="Value at recorded acquisition cost"
                />
              </div>

              {/* Dashboard detail panels */}
              <div className="admin-dashboard-panels">
                <section className="admin-panel">
                  <h3>Sales Summary</h3>

                  <p>
                    <span>Completed sales:</span>
                    <strong>{sales.totalSales ?? 0}</strong>
                  </p>

                  <p>
                    <span>Units sold:</span>
                    <strong>{sales.totalUnitsSold ?? 0}</strong>
                  </p>

                  <p>
                    <span>POS revenue:</span>
                    <strong>{money(sales.posRevenue)}</strong>
                  </p>

                  <p>
                    <span>Online revenue:</span>
                    <strong>{money(sales.onlineRevenue)}</strong>
                  </p>

                  <p>
                    <span>Cost of goods sold:</span>
                    <strong>{money(sales.costOfGoodsSold)}</strong>
                  </p>
                </section>

                <section className="admin-panel">
                  <h3>Inventory Alerts</h3>

                  <p>
                    <span>Low-stock variants:</span>
                    <strong>
                      {inventory?.lowStockVariantsCount ?? 0}
                    </strong>
                  </p>

                  <p>
                    <span>Out-of-stock variants:</span>
                    <strong>
                      {inventory?.outOfStockVariantsCount ?? 0}
                    </strong>
                  </p>

                  <p>
                    <span>Total variants:</span>
                    <strong>{inventory?.totalVariants ?? 0}</strong>
                  </p>

                  <p>
                    <span>Units received:</span>
                    <strong>{inventory?.receivedUnits ?? 0}</strong>
                  </p>

                  <p>
                    <span>Units returned:</span>
                    <strong>{inventory?.returnedUnits ?? 0}</strong>
                  </p>
                </section>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export default AdminDashboard;
