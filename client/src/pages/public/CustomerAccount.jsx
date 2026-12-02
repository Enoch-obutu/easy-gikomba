
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import API from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import "./CustomerAccount.css";

const money = (value) =>
  `KES ${Number(value || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatStatus = (status) => {
  if (!status) return "Unknown";

  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getStatusClass = (status) => {
  return String(status || "pending").toLowerCase().replaceAll("_", "-");
};

export default function CustomerAccount() {
  const { orderId } = useParams();
  const { user, updateUser } = useAuth();

  const [activeTab, setActiveTab] = useState("overview");

  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [cancelling, setCancelling] = useState(false);

  // Profile form state
  const [profileName, setProfileName] = useState(user?.fullName || "");
  const [profilePhone, setProfilePhone] = useState(user?.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");

  // Keep profile fields synchronized with AuthContext.
  useEffect(() => {
    setProfileName(user?.fullName || "");
    setProfilePhone(user?.phone || "");
  }, [user]);

  // Load customer order history and selected order.
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/api/orders");
      const customerOrders = response.data.orders || [];

      setOrders(customerOrders);

      if (orderId) {
        const orderResponse = await API.get(
          `/api/orders/${orderId}`
        );

        setSelectedOrder(orderResponse.data.order || null);
      } else {
        setSelectedOrder(null);
      }
    } catch (err) {
      console.error("Customer account loading error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load your account information. Please try again."
      );

      setSelectedOrder(null);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Save customer profile.
  const handleProfileUpdate = async (event) => {
    event.preventDefault();

    setProfileMessage("");
    setProfileError("");

    const trimmedName = profileName.trim();
    const trimmedPhone = profilePhone.trim();

    if (trimmedName.length < 2) {
      setProfileError(
        "Your full name must contain at least 2 characters."
      );
      return;
    }

    if (
      trimmedPhone &&
      !/^[+0-9\s()-]{7,20}$/.test(trimmedPhone)
    ) {
      setProfileError("Please enter a valid phone number.");
      return;
    }

    try {
      setSavingProfile(true);

      const response = await API.patch("/api/auth/me", {
        fullName: trimmedName,
        phone: trimmedPhone,
      });

      if (response.data.user) {
        updateUser(response.data.user);
      }

      setProfileMessage(
        response.data.message ||
          "Your profile has been updated successfully."
      );
    } catch (err) {
      console.error("Profile update error:", err);

      setProfileError(
        err.response?.data?.message ||
          "Unable to update your profile. Please try again."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  // Cancel an eligible customer order.
  const handleCancelOrder = async () => {
    if (!selectedOrder) return;

    const confirmed = window.confirm(
      "Are you sure you want to cancel this order?"
    );

    if (!confirmed) return;

    try {
      setCancelling(true);
      setError("");
      setMessage("");

      const response = await API.patch(
        `/api/orders/${selectedOrder.id}/cancel`
      );

      setMessage(
        response.data.message || "Your order has been cancelled."
      );

      await loadData();
    } catch (err) {
      console.error("Order cancellation error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to cancel this order."
      );
    } finally {
      setCancelling(false);
    }
  };

  const tabs = [
    { id: "overview", label: "Overview", icon: "⌂" },
    { id: "profile", label: "My Profile", icon: "♙" },
    { id: "orders", label: "My Orders", icon: "▤" },
  ];

  const totalOrders = orders.length;

  const totalSpent = orders
    .filter((order) => order.paymentStatus === "SUCCESS")
    .reduce(
      (total, order) => total + Number(order.totalAmount || 0),
      0
    );

  const pendingOrders = orders.filter(
    (order) =>
      order.status === "PENDING_PAYMENT" ||
      order.status === "PROCESSING"
  ).length;

  // Individual order details view.
  if (orderId && loading) {
    return (
      <main className="account-page">
        <div className="account-loading">
          Loading your order details...
        </div>
      </main>
    );
  }

  if (orderId && error && !selectedOrder) {
    return (
      <main className="account-page">
        <Link to="/account" className="account-back">
          ← My Account
        </Link>

        <div className="account-alert error">{error}</div>
      </main>
    );
  }

  if (orderId && selectedOrder) {
    const canCancel =
      !["CANCELLED", "SHIPPED", "DELIVERED"].includes(
        selectedOrder.status
      ) && selectedOrder.paymentStatus !== "SUCCESS";

    return (
      <main className="account-page">
        <Link to="/account" className="account-back">
          ← My Account
        </Link>

        <div className="account-order-heading">
          <div>
            <span className="account-eyebrow">ORDER DETAILS</span>
            <h2>
              Order {selectedOrder.orderNumber}
            </h2>
            <p>
              Placed on {formatDateTime(selectedOrder.createdAt)}
            </p>
          </div>

          <span
            className={`account-status status-${getStatusClass(
              selectedOrder.status
            )}`}
          >
            {formatStatus(selectedOrder.status)}
          </span>
        </div>

        {message && (
          <div className="account-alert success">{message}</div>
        )}

        {error && (
          <div className="account-alert error">{error}</div>
        )}

        <section className="account-card">
          <h2>Order Information</h2>

          <div className="account-detail-grid">
            <div>
              <span>Order number</span>
              <strong>{selectedOrder.orderNumber}</strong>
            </div>

            <div>
              <span>Order date</span>
              <strong>
                {formatDateTime(selectedOrder.createdAt)}
              </strong>
            </div>

            <div>
              <span>Order status</span>
              <strong>
                {formatStatus(selectedOrder.status)}
              </strong>
            </div>

            <div>
              <span>Payment status</span>
              <strong>
                {formatStatus(selectedOrder.paymentStatus)}
              </strong>
            </div>
          </div>
        </section>

        <section className="account-card">
          <h2>Delivery Information</h2>

          <div className="account-detail-grid">
            <div>
              <span>Recipient</span>
              <strong>{selectedOrder.recipientName || "—"}</strong>
            </div>

            <div>
              <span>Phone number</span>
              <strong>{selectedOrder.recipientPhone || "—"}</strong>
            </div>

            <div>
              <span>Delivery address</span>
              <strong>{selectedOrder.deliveryAddress || "—"}</strong>
            </div>

            <div>
              <span>City</span>
              <strong>{selectedOrder.deliveryCity || "—"}</strong>
            </div>

            {selectedOrder.deliveryNotes && (
              <div>
                <span>Delivery notes</span>
                <strong>{selectedOrder.deliveryNotes}</strong>
              </div>
            )}
          </div>
        </section>

        <section className="account-card">
          <h2>Items Ordered</h2>

          {(selectedOrder.items || []).map((item) => (
            <div className="account-item" key={item.id}>
              <div>
                <strong>{item.productName}</strong>
                <p>
                  {item.size ? `Size: ${item.size}` : ""}
                  {item.color ? ` | Colour: ${item.color}` : ""}
                  {item.sku ? ` | SKU: ${item.sku}` : ""}
                </p>
                <p>Quantity: {item.quantity}</p>
              </div>

              <strong>{money(item.lineTotal)}</strong>
            </div>
          ))}

          <div className="account-totals">
            <p>
              <span>Subtotal</span>
              <strong>{money(selectedOrder.subtotal)}</strong>
            </p>

            <p>
              <span>Delivery fee</span>
              <strong>{money(selectedOrder.deliveryFee)}</strong>
            </p>

            <p className="account-grand-total">
              <span>Total</span>
              <strong>{money(selectedOrder.totalAmount)}</strong>
            </p>
          </div>
        </section>

        <section className="account-card">
          <h2>Payment Information</h2>

          {(selectedOrder.payments || []).length === 0 ? (
            <p className="account-muted">
              No payment information is available yet.
            </p>
          ) : (
            selectedOrder.payments.map((payment) => (
              <div className="account-item" key={payment.id}>
                <div>
                  <strong>
                    {formatStatus(payment.method)}
                  </strong>
                  <p>
                    Status: {formatStatus(payment.status)}
                  </p>
                  {payment.paidAt && (
                    <p>Paid: {formatDateTime(payment.paidAt)}</p>
                  )}
                </div>

                <strong>{money(payment.amount)}</strong>
              </div>
            ))
          )}
        </section>

        {canCancel && (
          <button
            type="button"
            className="account-cancel-button"
            onClick={handleCancelOrder}
            disabled={cancelling}
          >
            {cancelling ? "Cancelling..." : "Cancel Order"}
          </button>
        )}
      </main>
    );
  }

  // Main account dashboard.
  return (
    <main className="account-page">
      <div className="account-welcome">
        <div>
          <span className="account-eyebrow">CUSTOMER ACCOUNT</span>
          <h1>Welcome, {user?.fullName || user?.name || "Customer"}</h1>
          <p>Manage your profile and keep track of your orders.</p>
        </div>
      </div>

      {error && (
        <div className="account-alert error">{error}</div>
      )}

      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="account-user">
            <div className="account-avatar">
              {(user?.fullName || user?.name || "C")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div>
              <strong>
                {user?.fullName || user?.name || "Customer"}
              </strong>
              <span>{user?.email || ""}</span>
            </div>
          </div>

          <nav className="account-navigation">
            {tabs.map((tab) => (
              <button
                type="button"
                key={tab.id}
                className={
                  activeTab === tab.id ? "active" : ""
                }
                onClick={() => {
                  setActiveTab(tab.id);
                  setProfileMessage("");
                  setProfileError("");
                }}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
                <span className="account-nav-arrow">›</span>
              </button>
            ))}
          </nav>

          <Link
            to="/shop"
            className="account-sidebar-shop"
          >
            Continue Shopping
          </Link>
        </aside>

        <section className="account-main">
          {activeTab === "overview" && (
            <>
              <div className="account-content-heading">
                <span className="account-eyebrow">
                  YOUR DASHBOARD
                </span>
                <h2>Account Overview</h2>
                <p>
                  Here's a summary of your Easy Gikomba activity.
                </p>
              </div>

              <div className="account-summary">
                <div className="account-stat">
                  <span>Total Orders</span>
                  <strong>{totalOrders}</strong>
                  <small>Orders placed</small>
                </div>

                <div className="account-stat">
                  <span>Total Spent</span>
                  <strong>{money(totalSpent)}</strong>
                  <small>Successfully paid orders</small>
                </div>

                <div className="account-stat">
                  <span>Active Orders</span>
                  <strong>{pendingOrders}</strong>
                  <small>Awaiting fulfilment or payment</small>
                </div>
              </div>

              <section className="account-card">
                <div className="account-section-heading">
                  <div>
                    <h2>Recent Orders</h2>
                    <p>Your latest purchases.</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab("orders")}
                  >
                    View All
                  </button>
                </div>

                {loading ? (
                  <p className="account-muted">
                    Loading your orders...
                  </p>
                ) : orders.length === 0 ? (
                  <div className="account-empty">
                    <p>You haven't placed any orders yet.</p>
                    <Link to="/shop" className="account-view-link">
                      Start Shopping
                    </Link>
                  </div>
                ) : (
                  orders.slice(0, 5).map((order) => (
                    <div
                      className="account-recent-order"
                      key={order.id}
                    >
                      <div>
                        <strong>{order.orderNumber}</strong>
                        <span>{formatDate(order.createdAt)}</span>
                      </div>

                      <div>
                        <strong>{money(order.totalAmount)}</strong>
                        <span
                          className={`account-status status-${getStatusClass(
                            order.status
                          )}`}
                        >
                          {formatStatus(order.status)}
                        </span>
                      </div>

                      <Link to={`/account/orders/${order.id}`}>
                        Details →
                      </Link>
                    </div>
                  ))
                )}
              </section>

              <section className="account-card">
                <h2>Personal Details</h2>

                <div className="account-detail-grid">
                  <div>
                    <span>Full name</span>
                    <strong>
                      {user?.fullName || user?.name || "Not provided"}
                    </strong>
                  </div>

                  <div>
                    <span>Email address</span>
                    <strong>{user?.email || "Not provided"}</strong>
                  </div>

                  <div>
                    <span>Phone number</span>
                    <strong>{user?.phone || "Not provided"}</strong>
                  </div>
                </div>

                <p className="account-profile-note">
                  Need to change your personal information?{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("profile")}
                  >
                    Edit Profile
                  </button>
                </p>
              </section>
            </>
          )}

          {activeTab === "profile" && (
            <>
              <div className="account-content-heading">
                <span className="account-eyebrow">
                  ACCOUNT SETTINGS
                </span>
                <h2>My Profile</h2>
                <p>Manage your personal information.</p>
              </div>

              <section className="account-card">
                <h2>Personal Details</h2>

                {profileMessage && (
                  <div className="account-alert success">
                    {profileMessage}
                  </div>
                )}

                {profileError && (
                  <div className="account-alert error">
                    {profileError}
                  </div>
                )}

                <form
                  onSubmit={handleProfileUpdate}
                  className="profile-form"
                >
                  <div className="profile-field">
                    <label htmlFor="profile-name">
                      Full name
                    </label>

                    <input
                      id="profile-name"
                      type="text"
                      value={profileName}
                      onChange={(event) =>
                        setProfileName(event.target.value)
                      }
                      placeholder="Enter your full name"
                      minLength={2}
                      required
                    />
                  </div>

                  <div className="profile-field">
                    <label htmlFor="profile-email">
                      Email address
                    </label>

                    <input
                      id="profile-email"
                      type="email"
                      value={user?.email || ""}
                      disabled
                    />

                    <small>
                      Your email address cannot be changed here.
                    </small>
                  </div>

                  <div className="profile-field">
                    <label htmlFor="profile-phone">
                      Phone number
                    </label>

                    <input
                      id="profile-phone"
                      type="tel"
                      value={profilePhone}
                      onChange={(event) =>
                        setProfilePhone(event.target.value)
                      }
                      placeholder="e.g. 0700785908"
                    />
                  </div>

                  <button
                    type="submit"
                    className="profile-save-button"
                    disabled={savingProfile}
                  >
                    {savingProfile
                      ? "Saving changes..."
                      : "Save Changes"}
                  </button>
                </form>
              </section>
            </>
          )}

          {activeTab === "orders" && (
            <>
              <div className="account-content-heading">
                <span className="account-eyebrow">
                  PURCHASE HISTORY
                </span>
                <h2>My Orders</h2>
                <p>View and track your purchases.</p>
              </div>

              <section className="account-card">
                {loading ? (
                  <p className="account-muted">
                    Loading your orders...
                  </p>
                ) : orders.length === 0 ? (
                  <div className="account-empty">
                    <p>You haven't placed any orders yet.</p>
                    <Link to="/shop" className="account-view-link">
                      Browse Products
                    </Link>
                  </div>
                ) : (
                  <div className="account-table-wrap">
                    <table className="account-table">
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Date</th>
                          <th>Total</th>
                          <th>Payment</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {orders.map((order) => (
                          <tr key={order.id}>
                            <td>
                              <strong>{order.orderNumber}</strong>
                            </td>

                            <td>{formatDate(order.createdAt)}</td>

                            <td>{money(order.totalAmount)}</td>

                            <td>
                              <span
                                className={`account-status status-${getStatusClass(
                                  order.paymentStatus
                                )}`}
                              >
                                {formatStatus(order.paymentStatus)}
                              </span>
                            </td>

                            <td>
                              <span
                                className={`account-status status-${getStatusClass(
                                  order.status
                                )}`}
                              >
                                {formatStatus(order.status)}
                              </span>
                            </td>

                            <td>
                              <Link
                                className="account-view-link"
                                to={`/account/orders/${order.id}`}
                              >
                                Details →
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
