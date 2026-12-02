
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Users,
  UserCheck,
  UserX,
  ShoppingBag,
  Eye,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  X,
  Mail,
  Phone,
  CalendarDays,
  MapPin,
  ShieldCheck,
  ShieldBan,
  LoaderCircle,
} from "lucide-react";

import API from "../../services/api";

const formatKES = (amount) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
  }).format(Number(amount || 0));

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const statusClass = (status) =>
  status === "SUCCESS" ? "customer-payment-paid" : "customer-payment-pending";

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [statistics, setStatistics] = useState({
    totalCustomers: 0,
    activeCustomers: 0,
    inactiveCustomers: 0,
  });

  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 20,
    totalCustomers: 0,
    totalPages: 0,
  });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const loadCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/api/admin/customers", {
        params: {
          search: search.trim(),
          status,
          page,
          limit: 20,
        },
      });

      setCustomers(response.data.customers || []);
      setStatistics(
        response.data.statistics || {
          totalCustomers: 0,
          activeCustomers: 0,
          inactiveCustomers: 0,
        }
      );
      setPagination(
        response.data.pagination || {
          currentPage: 1,
          pageSize: 20,
          totalCustomers: 0,
          totalPages: 0,
        }
      );
    } catch (err) {
      console.error("Load customers error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load customers. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openCustomerProfile = async (customerId) => {
    try {
      setDetailLoading(true);
      setDetailError("");
      setSelectedCustomer(null);

      const response = await API.get(
        `/api/admin/customers/${customerId}`
      );

      setSelectedCustomer(response.data.customer);
    } catch (err) {
      console.error("Customer profile error:", err);
      setDetailError(
        err.response?.data?.message ||
          "Unable to load customer profile."
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleCustomerStatus = async (customer) => {
    const nextStatus = !customer.isActive;

    const confirmed = window.confirm(
      nextStatus
        ? `Activate ${customer.fullName}'s account?`
        : `Deactivate ${customer.fullName}'s account?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(customer.id);

      await API.patch(
        `/api/admin/customers/${customer.id}/status`,
        {
          isActive: nextStatus,
        }
      );

      await loadCustomers();

      if (selectedCustomer?.id === customer.id) {
        await openCustomerProfile(customer.id);
      }
    } catch (err) {
      console.error("Update customer status error:", err);
      window.alert(
        err.response?.data?.message ||
          "Unable to update customer status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const handleStatusChange = (event) => {
    setStatus(event.target.value);
    setPage(1);
  };

  const closeProfile = () => {
    setSelectedCustomer(null);
    setDetailError("");
  };

  return (
    <div className="customers-page">
      <div className="customers-page-header">
        <div>
          <span className="customers-eyebrow">CUSTOMER MANAGEMENT</span>
          <h1>Customers</h1>
          <p>
            View customer accounts, monitor activity and manage
            customer relationships.
          </p>
        </div>

        <button
          type="button"
          className="customers-refresh-button"
          onClick={loadCustomers}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? "spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Statistics */}
      <div className="customers-stats-grid">
        <div className="customer-stat-card">
          <div className="customer-stat-icon gold">
            <Users size={21} />
          </div>
          <div>
            <span>Total customers</span>
            <strong>{statistics.totalCustomers}</strong>
          </div>
        </div>

        <div className="customer-stat-card">
          <div className="customer-stat-icon green">
            <UserCheck size={21} />
          </div>
          <div>
            <span>Active customers</span>
            <strong>{statistics.activeCustomers}</strong>
          </div>
        </div>

        <div className="customer-stat-card">
          <div className="customer-stat-icon red">
            <UserX size={21} />
          </div>
          <div>
            <span>Inactive customers</span>
            <strong>{statistics.inactiveCustomers}</strong>
          </div>
        </div>
      </div>

      {/* Customer directory */}
      <section className="customers-directory-card">
        <div className="customers-section-heading">
          <div>
            <h2>Customer Directory</h2>
            <p>
              {pagination.totalCustomers} customer record(s) found
            </p>
          </div>
        </div>

        <div className="customers-toolbar">
          <div className="customers-search">
            <Search size={18} />
            <input
              type="search"
              placeholder="Search by name, email or phone..."
              value={search}
              onChange={handleSearchChange}
            />
          </div>

          <select
            className="customers-status-filter"
            value={status}
            onChange={handleStatusChange}
          >
            <option value="ALL">All customers</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        {error && (
          <div className="customers-error">
            {error}
            <button type="button" onClick={loadCustomers}>
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className="customers-loading">
            <LoaderCircle className="spin" size={26} />
            <span>Loading customers...</span>
          </div>
        ) : !error && customers.length === 0 ? (
          <div className="customers-empty">
            <Users size={36} />
            <h3>No customers found</h3>
            <p>
              Try another search term or change the status filter.
            </p>
          </div>
        ) : (
          !error && (
            <>
              <div className="customers-table-wrapper">
                <table className="customers-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Contact</th>
                      <th>Orders</th>
                      <th>Total spent</th>
                      <th>Joined</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {customers.map((customer) => (
                      <tr key={customer.id}>
                        <td>
                          <div className="customer-name-cell">
                            <div className="customer-avatar">
                              {customer.fullName
                                ?.charAt(0)
                                .toUpperCase() || "C"}
                            </div>
                            <div>
                              <strong>{customer.fullName}</strong>
                              <small>{customer.email}</small>
                            </div>
                          </div>
                        </td>

                        <td>
                          {customer.phone || "—"}
                        </td>

                        <td>
                          <span className="customer-order-count">
                            {customer.orderCount || 0}
                          </span>
                        </td>

                        <td className="customer-spending">
                          {formatKES(customer.totalSpent)}
                        </td>

                        <td>{formatDate(customer.createdAt)}</td>

                        <td>
                          <span
                            className={`customer-status ${
                              customer.isActive
                                ? "active"
                                : "inactive"
                            }`}
                          >
                            <span />
                            {customer.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td>
                          <div className="customer-actions">
                            <button
                              type="button"
                              className="customer-action-view"
                              title="View customer"
                              onClick={() =>
                                openCustomerProfile(customer.id)
                              }
                            >
                              <Eye size={16} />
                            </button>

                            <button
                              type="button"
                              className={
                                customer.isActive
                                  ? "customer-action-deactivate"
                                  : "customer-action-activate"
                              }
                              title={
                                customer.isActive
                                  ? "Deactivate customer"
                                  : "Activate customer"
                              }
                              disabled={updatingId === customer.id}
                              onClick={() =>
                                toggleCustomerStatus(customer)
                              }
                            >
                              {updatingId === customer.id ? (
                                <LoaderCircle
                                  size={16}
                                  className="spin"
                                />
                              ) : customer.isActive ? (
                                <ShieldBan size={16} />
                              ) : (
                                <ShieldCheck size={16} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="customers-pagination">
                <span>
                  Page {pagination.currentPage} of{" "}
                  {Math.max(1, pagination.totalPages)}
                  {" · "}
                  {pagination.totalCustomers} customers
                </span>

                <div>
                  <button
                    type="button"
                    disabled={
                      page <= 1 || loading
                    }
                    onClick={() =>
                      setPage((current) => Math.max(1, current - 1))
                    }
                  >
                    <ChevronLeft size={17} />
                    Previous
                  </button>

                  <button
                    type="button"
                    disabled={
                      page >= pagination.totalPages || loading
                    }
                    onClick={() =>
                      setPage((current) => current + 1)
                    }
                  >
                    Next
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            </>
          )
        )}
      </section>

      {/* Customer profile modal */}
      {(detailLoading || detailError || selectedCustomer) && (
        <div
          className="customer-modal-backdrop"
          onClick={closeProfile}
        >
          <section
            className="customer-profile-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="customer-modal-header">
              <div>
                <span className="customers-eyebrow">
                  CUSTOMER PROFILE
                </span>
                <h2>Customer details</h2>
              </div>

              <button
                type="button"
                className="customer-modal-close"
                onClick={closeProfile}
                aria-label="Close customer profile"
              >
                <X size={21} />
              </button>
            </div>

            {detailLoading ? (
              <div className="customers-loading">
                <LoaderCircle size={26} className="spin" />
                Loading customer profile...
              </div>
            ) : detailError ? (
              <div className="customers-error">
                {detailError}
              </div>
            ) : selectedCustomer ? (
              <>
                <div className="customer-profile-summary">
                  <div className="customer-profile-avatar">
                    {selectedCustomer.fullName
                      ?.charAt(0)
                      .toUpperCase() || "C"}
                  </div>

                  <div>
                    <h3>{selectedCustomer.fullName}</h3>
                    <span
                      className={`customer-status ${
                        selectedCustomer.isActive
                          ? "active"
                          : "inactive"
                      }`}
                    >
                      <span />
                      {selectedCustomer.isActive
                        ? "Active account"
                        : "Inactive account"}
                    </span>
                  </div>
                </div>

                <div className="customer-profile-info">
                  <div>
                    <Mail size={17} />
                    <span>{selectedCustomer.email}</span>
                  </div>

                  <div>
                    <Phone size={17} />
                    <span>{selectedCustomer.phone || "No phone number"}</span>
                  </div>

                  <div>
                    <CalendarDays size={17} />
                    <span>
                      Joined {formatDate(selectedCustomer.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="customer-profile-stats">
                  <div>
                    <span>Total orders</span>
                    <strong>{selectedCustomer.orderCount || 0}</strong>
                  </div>

                  <div>
                    <span>Paid orders</span>
                    <strong>{selectedCustomer.paidOrderCount || 0}</strong>
                  </div>

                  <div>
                    <span>Total spent</span>
                    <strong>
                      {formatKES(selectedCustomer.totalSpent)}
                    </strong>
                  </div>
                </div>

                <div className="customer-order-history">
                  <div className="customer-history-heading">
                    <h3>Order history</h3>
                    <span>
                      {selectedCustomer.orders?.length || 0} recent
                    </span>
                  </div>

                  {!selectedCustomer.orders?.length ? (
                    <div className="customer-no-orders">
                      <ShoppingBag size={25} />
                      <p>This customer has not placed any orders.</p>
                    </div>
                  ) : (
                    <div className="customer-order-list">
                      {selectedCustomer.orders.map((order) => (
                        <article
                          className="customer-order-card"
                          key={order.id}
                        >
                          <div className="customer-order-card-top">
                            <div>
                              <strong>{order.orderNumber}</strong>
                              <small>{formatDate(order.createdAt)}</small>
                            </div>

                            <strong>
                              {formatKES(order.totalAmount)}
                            </strong>
                          </div>

                          <div className="customer-order-meta">
                            <span className="customer-order-status">
                              {String(order.status).replaceAll("_", " ")}
                            </span>

                            <span
                              className={`customer-payment-status ${statusClass(
                                order.paymentStatus
                              )}`}
                            >
                              {order.paymentStatus}
                            </span>
                          </div>

                          <div className="customer-order-items">
                            {order.items?.map((item) => (
                              <span key={item.id}>
                                {item.productName} × {item.quantity}
                              </span>
                            ))}
                          </div>

                          {order.deliveryCity && (
                            <div className="customer-delivery-location">
                              <MapPin size={14} />
                              {order.deliveryCity}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>

                <div className="customer-profile-footer">
                  <button
                    type="button"
                    className={
                      selectedCustomer.isActive
                        ? "customer-profile-deactivate"
                        : "customer-profile-activate"
                    }
                    disabled={updatingId === selectedCustomer.id}
                    onClick={() =>
                      toggleCustomerStatus(selectedCustomer)
                    }
                  >
                    {updatingId === selectedCustomer.id ? (
                      <LoaderCircle size={16} className="spin" />
                    ) : selectedCustomer.isActive ? (
                      <ShieldBan size={16} />
                    ) : (
                      <ShieldCheck size={16} />
                    )}

                    {selectedCustomer.isActive
                      ? "Deactivate account"
                      : "Activate account"}
                  </button>
                </div>
              </>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}

export default Customers;
