
import { useEffect, useState } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import API from "../../services/api";
import "./OrderConfirmation.css";

function formatPrice(value) {
  return `KES ${Number(value || 0).toLocaleString("en-KE")}`;
}

function OrderConfirmation() {
  const { orderId } = useParams();
  const location = useLocation();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadOrder() {
      try {
        const response = await API.get(`/api/orders/${orderId}`);
        setOrder(response.data.order);
      } catch (err) {
        console.error("Order confirmation error:", err);
        setError(
          err.response?.data?.message ||
          "Unable to retrieve your order details."
        );
      } finally {
        setLoading(false);
      }
    }

    loadOrder();
  }, [orderId]);

  if (loading) {
    return (
      <main className="confirmation-container">
        <p>Retrieving your order...</p>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="confirmation-container">
        <h2>Unable to display order</h2>
        <p>{error || "Order not found."}</p>
        <Link to="/shop">Return to Shop</Link>
      </main>
    );
  }

  const isCash = order.payments?.some(
    (payment) =>
      payment.method === "CASH" &&
      payment.status === "PENDING"
  );

  const isPaid = order.paymentStatus === "SUCCESS";
  const isCancelled = order.status === "CANCELLED";

  return (
    <main className="confirmation-container">
      <section className="confirmation-card">
        <div className={`confirmation-icon ${isCancelled ? "failed" : isPaid ? "success" : "pending"}`}>
          {isCancelled ? "!" : isPaid ? "✓" : "…"}
        </div>

        <span className="confirmation-eyebrow">
          EASY GIKOMBA
        </span>

        <h1>
          {isCancelled
            ? "Order Cancelled"
            : isPaid
              ? "Payment Successful!"
              : isCash
                ? "Order Placed Successfully!"
                : "Order Created"}
        </h1>

        <p className="confirmation-message">
          {isCancelled
            ? "This order has been cancelled."
            : isPaid
              ? "Your demonstration payment was successful. Your order is now being processed."
              : isCash
                ? "Your order is confirmed for cash on delivery. Payment is still pending until the store administrator confirms receipt."
                : "Your order has been created and is awaiting payment."}
        </p>

        <div className="confirmation-order-number">
          <span>Order Reference</span>
          <strong>{order.orderNumber}</strong>
        </div>

        <div className="confirmation-details">
          <div>
            <span>Order Status</span>
            <strong>{order.status.replaceAll("_", " ")}</strong>
          </div>

          <div>
            <span>Payment Status</span>
            <strong>{order.paymentStatus}</strong>
          </div>

          <div>
            <span>Payment Method</span>
            <strong>
              {location.state?.paymentMethod ||
                order.payments?.[order.payments.length - 1]?.method ||
                "Not recorded"}
            </strong>
          </div>

          <div>
            <span>Order Total</span>
            <strong>{formatPrice(order.totalAmount)}</strong>
          </div>
        </div>

        <div className="confirmation-items">
          <h2>Order Items</h2>

          {order.items?.map((item) => (
            <div className="confirmation-item" key={item.id}>
              <div>
                <strong>{item.productName}</strong>
                <small>
                  Quantity: {item.quantity}
                  {item.size ? ` · Size: ${item.size}` : ""}
                  {item.color ? ` · Colour: ${item.color}` : ""}
                </small>
              </div>

              <strong>{formatPrice(item.lineTotal)}</strong>
            </div>
          ))}
        </div>

        <div className="confirmation-delivery">
          <h2>Delivery Information</h2>
          <p><strong>{order.recipientName}</strong></p>
          <p>{order.recipientPhone}</p>
          <p>{order.deliveryAddress}, {order.deliveryCity}</p>
        </div>

        <div className="confirmation-actions">
          <Link to="/shop" className="confirmation-primary">
            Continue Shopping
          </Link>

          <Link to="/account" className="confirmation-secondary">
            My Account
          </Link>
        </div>
      </section>
    </main>
  );
}

export default OrderConfirmation;
