
import { useCallback, useEffect, useState } from "react";
import API from "../../services/api";

const STATUS_OPTIONS = [
  { value: "", label: "All Orders" },
  { value: "PENDING_PAYMENT", label: "Pending Payment" },
  { value: "PROCESSING", label: "Processing" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
];

function money(value) {
  return `KES ${Number(value || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getStatusClass(status) {
  return `order-status status-${String(status || "")
    .toLowerCase()
    .replaceAll("_", "-")}`;
}

function Orders() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = filter ? { status: filter } : {};

      const response = await API.get("/api/orders/admin", { params });
      const loadedOrders = response.data.orders || [];

      setOrders(loadedOrders);
      return loadedOrders;
    } catch (err) {
      console.error("Load orders error:", err);
      setError(
        err.response?.data?.message || "Unable to load orders."
      );
      return null;
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const paymentStatus = (order) => {
    if (!order) return "PENDING";

    if (order.paymentStatus) return order.paymentStatus;

    if (order.payments?.some((payment) => payment.status === "SUCCESS")) {
      return "SUCCESS";
    }

    return order.payments?.[0]?.status || "PENDING";
  };

  const paymentMethods = (order) => {
    if (!order.payments?.length) return "Not recorded";

    return [...new Set(order.payments.map((payment) => payment.method))]
      .join(", ");
  };

  const pendingCashPayment = (order) =>
    order.status !== "CANCELLED" &&
    paymentStatus(order) !== "SUCCESS" &&
    order.payments?.some(
      (payment) =>
        payment.method === "CASH" &&
        payment.status === "PENDING"
    );

  // Only successfully paid orders can be moved through fulfilment.
  const getActionLabel = (order) => {
    if (paymentStatus(order) !== "SUCCESS") return null;

    if (order.status === "PROCESSING") return "Mark Shipped";
    if (order.status === "SHIPPED") return "Mark Delivered";

    return null;
  };

  const handleStatusUpdate = async (order) => {
    // Additional frontend protection against shipping unpaid orders.
    if (paymentStatus(order) !== "SUCCESS") {
      setError("Payment must be successful before this order can be shipped.");
      return;
    }

    const nextStatus =
      order.status === "PROCESSING"
        ? "SHIPPED"
        : order.status === "SHIPPED"
          ? "DELIVERED"
          : null;

    if (!nextStatus) return;

    const confirmed = window.confirm(
      `Mark order ${order.orderNumber} as ${nextStatus}?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(order.id);
      setError("");
      setSuccess("");

      await API.patch(
        `/api/orders/admin/${order.id}/status`,
        { status: nextStatus }
      );

      setSuccess(`Order ${order.orderNumber} marked as ${nextStatus}.`);

      const updatedOrders = await loadOrders();

      if (selectedOrder?.id === order.id && updatedOrders) {
        const refreshedOrder = updatedOrders.find(
          (item) => item.id === order.id
        );

        if (refreshedOrder) {
          setSelectedOrder(refreshedOrder);
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update order status."
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleConfirmCash = async (order) => {
    const confirmed = window.confirm(
      `Confirm that cash payment for ${order.orderNumber} has been received?`
    );

    if (!confirmed) return;

    try {
      setActionLoading(order.id);
      setError("");
      setSuccess("");

      await API.patch(
        `/api/orders/admin/${order.id}/confirm-cash`
      );

      setSuccess(
        `Cash payment for ${order.orderNumber} confirmed successfully.`
      );

      const updatedOrders = await loadOrders();

      if (selectedOrder?.id === order.id && updatedOrders) {
        const refreshedOrder = updatedOrders.find(
          (item) => item.id === order.id
        );

        if (refreshedOrder) {
          setSelectedOrder(refreshedOrder);
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to confirm cash payment."
      );
    } finally {
      setActionLoading("");
    }
  };

  const filteredOrders = orders.filter((order) => {
    const searchText = search.trim().toLowerCase();

    if (!searchText) return true;

    return [
      order.orderNumber,
      order.recipientName,
      order.recipientPhone,
      order.deliveryCity,
      order.user?.fullName,
      order.user?.email,
    ]
      .filter(Boolean)
      .some((value) =>
        String(value).toLowerCase().includes(searchText)
      );
  });

  return (
    <div className="admin-page-content">
      <div className="admin-page-heading">
        <div>
          <h1>Orders Management</h1>
          <p>Manage customer orders, delivery and payments.</p>
        </div>

        <button
          className="admin-secondary-button"
          onClick={loadOrders}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Orders"}
        </button>
      </div>

      {success && (
        <div className="admin-success-message">{success}</div>
      )}

      {error && (
        <div className="admin-error-message">{error}</div>
      )}

      <div className="orders-summary">
        <div className="orders-summary-card">
          <span>Orders displayed</span>
          <strong>{filteredOrders.length}</strong>
        </div>

        <div className="orders-summary-card">
          <span>Processing</span>
          <strong>
            {orders.filter((order) => order.status === "PROCESSING").length}
          </strong>
        </div>

        <div className="orders-summary-card">
          <span>Shipped</span>
          <strong>
            {orders.filter((order) => order.status === "SHIPPED").length}
          </strong>
        </div>

        <div className="orders-summary-card">
          <span>Pending payments</span>
          <strong>
            {orders.filter((order) => paymentStatus(order) === "PENDING").length}
          </strong>
        </div>
      </div>

      <div className="orders-toolbar">
        <input
          type="search"
          placeholder="Search order number, customer or phone..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="admin-empty-state">Loading orders...</div>
      ) : filteredOrders.length === 0 ? (
        <div className="admin-empty-state">
          <h3>No orders found</h3>
          <p>There are no orders matching your search or filter.</p>
        </div>
      ) : (
        <div className="admin-table-wrapper">
          <table className="admin-data-table orders-table">
            <thead>
              <tr>
                <th>Order Number</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Order Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <strong>{order.orderNumber}</strong>
                  </td>

                  <td>
                    <strong>{order.recipientName}</strong>
                    <small className="table-subtext">
                      {order.recipientPhone}
                    </small>
                  </td>

                  <td>{formatDate(order.createdAt)}</td>

                  <td>{money(order.totalAmount)}</td>

                  <td>
                    <span className={getStatusClass(paymentStatus(order))}>
                      {paymentStatus(order)}
                    </span>
                    <small className="table-subtext">
                      {paymentMethods(order)}
                    </small>
                  </td>

                  <td>
                    <span className={getStatusClass(order.status)}>
                      {order.status?.replaceAll("_", " ")}
                    </span>
                  </td>

                  <td>
                    <div className="order-action-buttons">
                      <button
                        className="admin-small-button"
                        onClick={() => setSelectedOrder(order)}
                      >
                        View
                      </button>

                      {getActionLabel(order) && (
                        <button
                          className="admin-small-button primary"
                          disabled={actionLoading === order.id}
                          onClick={() => handleStatusUpdate(order)}
                        >
                          {actionLoading === order.id
                            ? "Updating..."
                            : getActionLabel(order)}
                        </button>
                      )}

                      {pendingCashPayment(order) && (
                        <button
                          className="admin-small-button success"
                          disabled={actionLoading === order.id}
                          onClick={() => handleConfirmCash(order)}
                        >
                          {actionLoading === order.id
                            ? "Confirming..."
                            : "Confirm Cash"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedOrder && (
        <div
          className="order-modal-overlay"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="order-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="order-modal-header">
              <div>
                <h2>Order Details</h2>
                <p>{selectedOrder.orderNumber}</p>
              </div>

              <button
                className="order-modal-close"
                onClick={() => setSelectedOrder(null)}
              >
                ×
              </button>
            </div>

            <div className="order-detail-grid">
              <div>
                <span>Customer</span>
                <strong>{selectedOrder.recipientName}</strong>
              </div>

              <div>
                <span>Phone</span>
                <strong>{selectedOrder.recipientPhone}</strong>
              </div>

              <div>
                <span>Email</span>
                <strong>{selectedOrder.user?.email || "Not available"}</strong>
              </div>

              <div>
                <span>Order Date</span>
                <strong>{formatDate(selectedOrder.createdAt)}</strong>
              </div>

              <div>
                <span>Delivery Address</span>
                <strong>
                  {selectedOrder.deliveryAddress},{" "}
                  {selectedOrder.deliveryCity}
                </strong>
              </div>

              <div>
                <span>Delivery Notes</span>
                <strong>{selectedOrder.deliveryNotes || "None"}</strong>
              </div>

              <div>
                <span>Order Status</span>
                <strong>{selectedOrder.status}</strong>
              </div>

              <div>
                <span>Payment Status</span>
                <strong>{paymentStatus(selectedOrder)}</strong>
              </div>
            </div>

            <h3 className="order-items-heading">Ordered Products</h3>

            <div className="order-items-list">
              {selectedOrder.items?.map((item) => (
                <div className="order-item-row" key={item.id}>
                  <div>
                    <strong>{item.productName}</strong>
                    <small>
                      SKU: {item.sku || "—"} | Size: {item.size || "—"} |
                      Color: {item.color || "—"}
                    </small>
                    <small>Quantity: {item.quantity}</small>
                  </div>

                  <strong>{money(item.lineTotal)}</strong>
                </div>
              ))}
            </div>

            <div className="order-total-breakdown">
              <p>
                <span>Subtotal</span>
                <strong>{money(selectedOrder.subtotal)}</strong>
              </p>

              <p>
                <span>Delivery Fee</span>
                <strong>{money(selectedOrder.deliveryFee)}</strong>
              </p>

              <p className="order-grand-total">
                <span>Total</span>
                <strong>{money(selectedOrder.totalAmount)}</strong>
              </p>
            </div>

            <h3 className="order-items-heading">Payment History</h3>

            {selectedOrder.payments?.length ? (
              selectedOrder.payments.map((payment) => (
                <div className="order-payment-row" key={payment.id}>
                  <span>
                    {payment.method} — {payment.status}
                  </span>
                  <strong>{money(payment.amount)}</strong>
                </div>
              ))
            ) : (
              <p>No payment records found.</p>
            )}

            <section className="order-status-management">
              <h3>Order Fulfilment</h3>

              <p>
                Current status:{" "}
                <strong>{selectedOrder.status}</strong>
              </p>

              {paymentStatus(selectedOrder) !== "SUCCESS" ? (
                <p className="admin-error-message">
                  Payment must be successful before this order can be shipped.
                </p>
              ) : getActionLabel(selectedOrder) ? (
                <button
                  className="admin-primary-button"
                  disabled={actionLoading === selectedOrder.id}
                  onClick={() => handleStatusUpdate(selectedOrder)}
                >
                  {actionLoading === selectedOrder.id
                    ? "Updating..."
                    : getActionLabel(selectedOrder)}
                </button>
              ) : (
                <p>
                  {selectedOrder.status === "DELIVERED"
                    ? "This order has been delivered."
                    : "No further fulfilment action is available."}
                </p>
              )}
            </section>

            <div className="order-modal-footer">
              {pendingCashPayment(selectedOrder) && (
                <button
                  className="admin-primary-button"
                  disabled={actionLoading === selectedOrder.id}
                  onClick={() => handleConfirmCash(selectedOrder)}
                >
                  {actionLoading === selectedOrder.id
                    ? "Confirming..."
                    : "Confirm Cash Payment"}
                </button>
              )}

              <button
                className="admin-secondary-button"
                onClick={() => setSelectedOrder(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Orders;
