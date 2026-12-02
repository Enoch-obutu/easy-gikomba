
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshCw,
  TrendingUp,
  ShoppingBag,
  Wallet,
  Receipt,
  ChartNoAxesCombined,
  AlertTriangle,
  Download,
} from "lucide-react";
import api from "../../services/api";

const formatKES = (amount) =>
  `KES ${Number(amount || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const initialReport = {
  report: {
    period: "daily",
    timezone: "Africa/Nairobi",
    currency: "KES",
    startDate: "",
    endDate: "",
  },
  summary: {
    totalSales: 0,
    posSalesCount: 0,
    onlineOrdersCount: 0,
    totalUnitsSold: 0,
    salesRevenue: 0,
    posRevenue: 0,
    onlineRevenue: 0,
    costOfGoodsSold: 0,
    grossProfitOrLoss: 0,
    totalExpenses: 0,
    netProfitOrLoss: 0,
    profitCalculationComplete: true,
    itemsWithUnknownCost: 0,
  },
  paymentBreakdown: {
    CASH: 0,
    MPESA: 0,
    CARD: 0,
    UNKNOWN: 0,
  },
  expenseBreakdown: [],
  topProducts: [],
};

function Reports() {
  const [period, setPeriod] = useState("daily");
  const [date, setDate] = useState(today());
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(today());

  const [data, setData] = useState(initialReport);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = { period };

      if (period === "custom") {
        if (!startDate || !endDate) {
          setError("Select both the start date and end date.");
          setLoading(false);
          return;
        }

        if (startDate > endDate) {
          setError("The start date cannot be after the end date.");
          setLoading(false);
          return;
        }

        params.startDate = startDate;
        params.endDate = endDate;
      } else {
        params.date = date;
      }

      const response = await api.get("/api/reports/sales", {
        params,
      });

      setData({
        ...initialReport,
        ...response.data,
        report: {
          ...initialReport.report,
          ...(response.data.report || {}),
        },
        summary: {
          ...initialReport.summary,
          ...(response.data.summary || {}),
        },
        paymentBreakdown: {
          ...initialReport.paymentBreakdown,
          ...(response.data.paymentBreakdown || {}),
        },
        expenseBreakdown: response.data.expenseBreakdown || [],
        topProducts: response.data.topProducts || [],
      });
    } catch (err) {
      console.error("Load sales report error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load the sales report."
      );
    } finally {
      setLoading(false);
    }
  }, [period, date, startDate, endDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const summary = data.summary;
  const paymentBreakdown = data.paymentBreakdown;

  const totalPayments = Object.values(paymentBreakdown).reduce(
    (total, amount) => total + Number(amount || 0),
    0
  );

  const maxPayment = Math.max(
    ...Object.values(paymentBreakdown).map(Number),
    1
  );

  const maxExpense = Math.max(
    ...data.expenseBreakdown.map((item) =>
      Number(item.amount || 0)
    ),
    1
  );

  const maxProductRevenue = Math.max(
    ...data.topProducts.map((item) =>
      Number(item.revenue || 0)
    ),
    1
  );

  const dateRange = useMemo(() => {
    const start = data.report.startDate;
    const end = data.report.endDate;

    if (start && end) {
      return start === end
        ? start
        : `${start} to ${end}`;
    }

    return "Selected reporting period";
  }, [data.report.startDate, data.report.endDate]);

  const periodLabel = {
    daily: "Daily Report",
    weekly: "Weekly Report",
    monthly: "Monthly Report",
    custom: "Custom Date Report",
  }[period];

  const exportCSV = () => {
    const rows = [
      ["EASY GIKOMBA - SALES REPORT"],
      ["Period", periodLabel],
      ["Date range", dateRange],
      [],
      ["SALES SUMMARY"],
      ["Metric", "Amount / Value"],
      ["Total sales", summary.totalSales],
      ["POS sales", summary.posSalesCount],
      ["Online orders", summary.onlineOrdersCount],
      ["Units sold", summary.totalUnitsSold],
      ["Sales revenue", summary.salesRevenue],
      ["POS revenue", summary.posRevenue],
      ["Online revenue", summary.onlineRevenue],
      ["Cost of goods sold", summary.costOfGoodsSold],
      ["Gross profit or loss", summary.grossProfitOrLoss],
      ["Total expenses", summary.totalExpenses],
      ["Net profit or loss", summary.netProfitOrLoss],
      [],
      ["PAYMENT BREAKDOWN"],
      ["Payment method", "Amount"],
      ...Object.entries(paymentBreakdown),
      [],
      ["EXPENSE BREAKDOWN"],
      ["Category", "Amount"],
      ...data.expenseBreakdown.map((item) => [
        item.category,
        item.amount,
      ]),
      [],
      ["TOP PRODUCTS"],
      [
        "Product",
        "SKU",
        "Quantity sold",
        "Revenue",
        "Cost of goods sold",
        "Gross profit or loss",
        "POS units",
        "Online units",
      ],
      ...data.topProducts.map((item) => [
        item.productName,
        item.sku,
        item.quantitySold,
        item.revenue,
        item.costOfGoodsSold,
        item.grossProfitOrLoss,
        item.channels?.POS || 0,
        item.channels?.ONLINE || 0,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => {
            const text = String(value ?? "");
            return `"${text.replace(/"/g, '""')}"`;
          })
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `easy-gikomba-sales-report-${today()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handlePeriodChange = (event) => {
    setPeriod(event.target.value);
  };

  return (
    <div className="admin-page-content reports-page">
      {/* Page heading */}
      <div className="admin-page-heading reports-heading">
        <div>
          <h1>Sales Reports</h1>
          <p>
            Monitor revenue, business expenses and profitability.
          </p>
        </div>

        <div className="reports-heading-actions">
          <button
            type="button"
            className="admin-secondary-button"
            onClick={loadReport}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>

          <button
            type="button"
            className="admin-primary-button"
            onClick={exportCSV}
            disabled={loading || Boolean(error)}
          >
            <Download size={15} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <section className="reports-filter-card">
        <div className="reports-filter-title">
          <div>
            <h2>Reporting Period</h2>
            <p>Select the period you want to analyse.</p>
          </div>

          <span className="reports-timezone">
            {data.report.timezone || "Africa/Nairobi"}
          </span>
        </div>

        <div className="reports-filter-controls">
          <div className="reports-filter-field">
            <label htmlFor="report-period">
              Report type
            </label>

            <select
              id="report-period"
              value={period}
              onChange={handlePeriodChange}
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="custom">Custom range</option>
            </select>
          </div>

          {period === "custom" ? (
            <>
              <div className="reports-filter-field">
                <label htmlFor="report-start-date">
                  Start date
                </label>
                <input
                  id="report-start-date"
                  type="date"
                  value={startDate}
                  onChange={(event) =>
                    setStartDate(event.target.value)
                  }
                />
              </div>

              <div className="reports-filter-field">
                <label htmlFor="report-end-date">
                  End date
                </label>
                <input
                  id="report-end-date"
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(event) =>
                    setEndDate(event.target.value)
                  }
                />
              </div>
            </>
          ) : (
            <div className="reports-filter-field">
              <label htmlFor="report-date">
                Select date
              </label>
              <input
                id="report-date"
                type="date"
                value={date}
                onChange={(event) =>
                  setDate(event.target.value)
                }
              />
            </div>
          )}

          <button
            type="button"
            className="admin-primary-button reports-apply-button"
            onClick={loadReport}
            disabled={loading}
          >
            Apply Filters
          </button>
        </div>

        <div className="reports-selected-period">
          <span>{periodLabel}</span>
          <strong>{dateRange}</strong>
        </div>
      </section>

      {error && (
        <div className="admin-error-message">
          {error}
        </div>
      )}

      {/* Missing cost warning */}
      {!loading &&
        !error &&
        !summary.profitCalculationComplete && (
          <div className="reports-warning">
            <AlertTriangle size={19} />
            <div>
              <strong>Profit calculation is incomplete</strong>
              <p>
                {summary.itemsWithUnknownCost} item(s) have
                missing acquisition cost information. Review
                product costs before relying on the profit figures.
              </p>
            </div>
          </div>
        )}

      {/* Loading */}
      {loading ? (
        <div className="reports-loading">
          <RefreshCw size={22} className="reports-spinner" />
          <p>Loading your sales report...</p>
        </div>
      ) : !error ? (
        <>
          {/* Main financial cards */}
          <section className="reports-financial-grid">
            <div className="report-metric-card">
              <div className="report-metric-top">
                <span>Total Revenue</span>
                <div className="report-metric-icon gold">
                  <Wallet size={19} />
                </div>
              </div>
              <strong>{formatKES(summary.salesRevenue)}</strong>
              <small>POS and online sales</small>
            </div>

            <div className="report-metric-card">
              <div className="report-metric-top">
                <span>Gross Profit / Loss</span>
                <div className="report-metric-icon green">
                  <TrendingUp size={19} />
                </div>
              </div>
              <strong
                className={
                  Number(summary.grossProfitOrLoss) < 0
                    ? "negative-value"
                    : "positive-value"
                }
              >
                {formatKES(summary.grossProfitOrLoss)}
              </strong>
              <small>Revenue less cost of goods sold</small>
            </div>

            <div className="report-metric-card">
              <div className="report-metric-top">
                <span>Total Expenses</span>
                <div className="report-metric-icon red">
                  <Receipt size={19} />
                </div>
              </div>
              <strong>{formatKES(summary.totalExpenses)}</strong>
              <small>Recorded business expenses</small>
            </div>

            <div className="report-metric-card">
              <div className="report-metric-top">
                <span>Net Profit / Loss</span>
                <div className="report-metric-icon purple">
                  <ChartNoAxesCombined size={19} />
                </div>
              </div>
              <strong
                className={
                  Number(summary.netProfitOrLoss) < 0
                    ? "negative-value"
                    : "positive-value"
                }
              >
                {formatKES(summary.netProfitOrLoss)}
              </strong>
              <small>After recorded expenses</small>
            </div>
          </section>

          {/* Sales statistics */}
          <section className="reports-secondary-grid">
            <div className="report-stat-card">
              <ShoppingBag size={20} />
              <div>
                <span>Completed Sales</span>
                <strong>{summary.totalSales}</strong>
              </div>
            </div>

            <div className="report-stat-card">
              <StoreIcon />
              <div>
                <span>POS Sales</span>
                <strong>{summary.posSalesCount}</strong>
              </div>
            </div>

            <div className="report-stat-card">
              <ShoppingBag size={20} />
              <div>
                <span>Online Orders</span>
                <strong>{summary.onlineOrdersCount}</strong>
              </div>
            </div>

            <div className="report-stat-card">
              <PackageIcon />
              <div>
                <span>Units Sold</span>
                <strong>{summary.totalUnitsSold}</strong>
              </div>
            </div>
          </section>

          {/* Revenue and costs */}
          <section className="reports-content-grid">
            <div className="report-panel">
              <div className="report-panel-heading">
                <div>
                  <h2>Revenue Breakdown</h2>
                  <p>Where your sales revenue comes from.</p>
                </div>
              </div>

              <div className="report-breakdown-list">
                <div className="report-breakdown-item">
                  <div>
                    <span>POS Revenue</span>
                    <strong>{formatKES(summary.posRevenue)}</strong>
                  </div>
                  <div className="report-progress-track">
                    <div
                      className="report-progress-fill gold-fill"
                      style={{
                        width: `${
                          summary.salesRevenue > 0
                            ? Math.min(
                                100,
                                (summary.posRevenue /
                                  summary.salesRevenue) *
                                  100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div className="report-breakdown-item">
                  <div>
                    <span>Online Revenue</span>
                    <strong>{formatKES(summary.onlineRevenue)}</strong>
                  </div>
                  <div className="report-progress-track">
                    <div
                      className="report-progress-fill green-fill"
                      style={{
                        width: `${
                          summary.salesRevenue > 0
                            ? Math.min(
                                100,
                                (summary.onlineRevenue /
                                  summary.salesRevenue) *
                                  100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="report-cost-summary">
                <div>
                  <span>Sales Revenue</span>
                  <strong>{formatKES(summary.salesRevenue)}</strong>
                </div>
                <div>
                  <span>Cost of Goods Sold</span>
                  <strong>{formatKES(summary.costOfGoodsSold)}</strong>
                </div>
                <div>
                  <span>Gross Profit / Loss</span>
                  <strong>{formatKES(summary.grossProfitOrLoss)}</strong>
                </div>
                <div>
                  <span>Business Expenses</span>
                  <strong>{formatKES(summary.totalExpenses)}</strong>
                </div>
                <div className="report-net-row">
                  <span>Net Profit / Loss</span>
                  <strong>{formatKES(summary.netProfitOrLoss)}</strong>
                </div>
              </div>
            </div>

            {/* Payment methods */}
            <div className="report-panel">
              <div className="report-panel-heading">
                <div>
                  <h2>Payment Breakdown</h2>
                  <p>Revenue by payment method.</p>
                </div>
              </div>

              <div className="payment-breakdown">
                {Object.entries(paymentBreakdown).map(
                  ([method, amount]) => (
                    <div
                      className="payment-breakdown-item"
                      key={method}
                    >
                      <div className="payment-breakdown-label">
                        <span>{method}</span>
                        <strong>{formatKES(amount)}</strong>
                      </div>

                      <div className="report-progress-track">
                        <div
                          className="report-progress-fill gold-fill"
                          style={{
                            width: `${
                              totalPayments > 0
                                ? (Number(amount) / maxPayment) * 100
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          </section>

          {/* Expenses and top products */}
          <section className="reports-content-grid">
            <div className="report-panel">
              <div className="report-panel-heading">
                <div>
                  <h2>Expense Breakdown</h2>
                  <p>Business expenditure by category.</p>
                </div>
              </div>

              {data.expenseBreakdown.length === 0 ? (
                <div className="report-empty">
                  No expenses recorded for this period.
                </div>
              ) : (
                <div className="report-bar-list">
                  {data.expenseBreakdown.map((item, index) => (
                    <div
                      className="report-bar-item"
                      key={`${item.category}-${index}`}
                    >
                      <div className="report-bar-label">
                        <span>
                          {String(item.category || "OTHER")
                            .replaceAll("_", " ")}
                        </span>
                        <strong>{formatKES(item.amount)}</strong>
                      </div>

                      <div className="report-progress-track">
                        <div
                          className="report-progress-fill gold-fill"
                          style={{
                            width: `${
                              (Number(item.amount || 0) /
                                maxExpense) *
                              100
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="report-panel">
              <div className="report-panel-heading">
                <div>
                  <h2>Top Selling Products</h2>
                  <p>Products ranked by sales revenue.</p>
                </div>
              </div>

              {data.topProducts.length === 0 ? (
                <div className="report-empty">
                  No product sales recorded for this period.
                </div>
              ) : (
                <div className="report-bar-list">
                  {data.topProducts.map((product, index) => (
                    <div
                      className="report-bar-item"
                      key={`${product.sku}-${index}`}
                    >
                      <div className="report-product-heading">
                        <div>
                          <strong>{product.productName}</strong>
                          <small>
                            {product.sku || "No SKU"} ·{" "}
                            {product.quantitySold} units sold
                          </small>
                        </div>

                        <strong>{formatKES(product.revenue)}</strong>
                      </div>

                      <div className="report-progress-track">
                        <div
                          className="report-progress-fill green-fill"
                          style={{
                            width: `${
                              (Number(product.revenue || 0) /
                                maxProductRevenue) *
                              100
                            }%`,
                          }}
                        />
                      </div>

                      <div className="report-product-channels">
                        <span>
                          POS: {product.channels?.POS || 0}
                        </span>
                        <span>
                          Online: {product.channels?.ONLINE || 0}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Detailed product table */}
          <section className="report-panel report-products-table-panel">
            <div className="report-panel-heading">
              <div>
                <h2>Product Performance</h2>
                <p>
                  Revenue, stock acquisition costs and profit by product.
                </p>
              </div>
            </div>

            {data.topProducts.length === 0 ? (
              <div className="report-empty">
                No product performance data available.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="reports-products-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Units Sold</th>
                      <th>Revenue</th>
                      <th>COGS</th>
                      <th>Gross Profit / Loss</th>
                      <th>Cost Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {data.topProducts.map((product, index) => (
                      <tr key={`${product.sku}-${index}`}>
                        <td>
                          <strong>{product.productName}</strong>
                        </td>
                        <td>{product.sku || "—"}</td>
                        <td>{product.quantitySold}</td>
                        <td>{formatKES(product.revenue)}</td>
                        <td>
                          {formatKES(product.costOfGoodsSold)}
                        </td>
                        <td>
                          {formatKES(product.grossProfitOrLoss)}
                        </td>
                        <td>
                          <span
                            className={`report-cost-status ${
                              product.profitCalculationComplete
                                ? "complete"
                                : "incomplete"
                            }`}
                          >
                            {product.profitCalculationComplete
                              ? "Complete"
                              : "Incomplete"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function StoreIcon() {
  return <ShoppingBag size={20} />;
}

function PackageIcon() {
  return <Receipt size={20} />;
}

export default Reports;
