
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import "./Checkout.css";

function formatPrice(value) {
  return `KES ${Number(value || 0).toLocaleString("en-KE")}`;
}

function Checkout() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [paymentError, setPaymentError] = useState("");

  const [orderId, setOrderId] = useState(null);

  const [form, setForm] = useState({
    recipientName: user?.fullName || "",
    recipientPhone: user?.phone || "",
    deliveryAddress: "",
    deliveryCity: "",
    deliveryNotes: "",
  });

  const [paymentMethod, setPaymentMethod] = useState("MPESA");
  const [demoPin, setDemoPin] = useState("");

  const loadCart = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/api/cart");
      setCart(response.data.cart || null);
    } catch (err) {
      console.error("Checkout cart error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to retrieve your cart."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      navigate("/login", {
        state: { from: "/checkout" },
      });
      return;
    }

    if (user.role !== "CUSTOMER") {
      navigate("/admin");
      return;
    }

    loadCart();
  }, [user, navigate, loadCart]);

  const items = cart?.items || [];

  const subtotal = items.reduce((total, item) => {
    const variant = item.variant;
    const product = variant?.product;

    const unitPrice =
      variant?.priceOverride != null
        ? Number(variant.priceOverride)
        : Number(product?.price || 0);

    return total + unitPrice * Number(item.quantity || 0);
  }, 0);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function processPayment(currentOrderId) {
    setSubmitting(true);
    setPaymentError("");

    try {
      const payload = {
        orderId: currentOrderId,
        method: paymentMethod,
      };

      if (paymentMethod !== "CASH") {
        payload.demoPin = demoPin;
      }

      const response = await API.post(
        "/api/payments/simulate",
        payload
      );

      if (response.data.paymentStatus === "FAILED") {
        setPaymentError(
          response.data.message ||
          "Payment was declined. Please try again."
        );
        setDemoPin("");
        return;
      }

      navigate(`/order-confirmation/${currentOrderId}`, {
        state: {
          paymentMethod,
          paymentStatus: response.data.paymentStatus,
          message: response.data.message,
        },
      });
    } catch (err) {
      console.error("Payment error:", err);
      setPaymentError(
        err.response?.data?.message ||
        "Unable to process payment. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckout(event) {
    event.preventDefault();

    setError("");
    setPaymentError("");

    if (!form.recipientName.trim() ||
        !form.recipientPhone.trim() ||
        !form.deliveryAddress.trim() ||
        !form.deliveryCity.trim()) {
      setError("Please complete all required delivery fields.");
      return;
    }

    if (paymentMethod !== "CASH" && !demoPin.trim()) {
      setError("Please enter your demonstration payment PIN.");
      return;
    }

    if (!items.length) {
      setError("Your shopping cart is empty.");
      return;
    }

    setSubmitting(true);

    try {
      // Create the order only once.
      const orderResponse = await API.post("/api/orders", {
        recipientName: form.recipientName.trim(),
        recipientPhone: form.recipientPhone.trim(),
        deliveryAddress: form.deliveryAddress.trim(),
        deliveryCity: form.deliveryCity.trim(),
        deliveryNotes: form.deliveryNotes.trim(),
      });

      const createdOrder = orderResponse.data.order;

      if (!createdOrder?.id) {
        throw new Error("The order was created without an order ID.");
      }

      setOrderId(createdOrder.id);

      // Continue using this same order for payment.
      await processPayment(createdOrder.id);
    } catch (err) {
      console.error("Order creation error:", err);
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to create your order."
      );
      setSubmitting(false);
    }
  }

  if (!user || user.role !== "CUSTOMER") {
    return (
      <main className="checkout-container">
        <p>Opening checkout...</p>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="checkout-container">
        <p>Loading checkout...</p>
      </main>
    );
  }

  if (!items.length && !orderId) {
    return (
      <main className="checkout-container">
        <div className="checkout-empty">
          <h2>Your cart is empty</h2>
          <p>Add products before proceeding to checkout.</p>
          <Link to="/shop">Continue Shopping</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="checkout-container">
      <div className="checkout-heading">
        <span>EASY GIKOMBA</span>
        <h1>Checkout</h1>
        <p>Provide your delivery details and choose a payment method.</p>
      </div>

      <div className="checkout-layout">
        <form
          className="checkout-form"
          onSubmit={
            orderId
              ? (event) => {
                  event.preventDefault();
                  processPayment(orderId);
                }
              : handleCheckout
          }
        >
          {!orderId ? (
            <>
              <section className="checkout-section">
                <h2>1. Delivery Information</h2>

                <div className="checkout-field">
                  <label htmlFor="recipientName">Recipient Name *</label>
                  <input
                    id="recipientName"
                    name="recipientName"
                    value={form.recipientName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="recipientPhone">Phone Number *</label>
                  <input
                    id="recipientPhone"
                    name="recipientPhone"
                    type="tel"
                    placeholder="e.g. 07XXXXXXXX"
                    value={form.recipientPhone}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="deliveryCity">City / Town *</label>
                  <input
                    id="deliveryCity"
                    name="deliveryCity"
                    placeholder="e.g. Nairobi"
                    value={form.deliveryCity}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="deliveryAddress">
                    Delivery Address *
                  </label>
                  <textarea
                    id="deliveryAddress"
                    name="deliveryAddress"
                    placeholder="Enter your estate, street, building or delivery location"
                    value={form.deliveryAddress}
                    onChange={handleChange}
                    rows="3"
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="deliveryNotes">
                    Additional Delivery Notes
                  </label>
                  <textarea
                    id="deliveryNotes"
                    name="deliveryNotes"
                    placeholder="Optional directions or instructions"
                    value={form.deliveryNotes}
                    onChange={handleChange}
                    rows="2"
                  />
                </div>
              </section>

              <section className="checkout-section">
                <h2>2. Payment Method</h2>

                <div className="payment-options">
                  <label className={paymentMethod === "MPESA" ? "chosen" : ""}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="MPESA"
                      checked={paymentMethod === "MPESA"}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                    />
                    <span>
                      <strong>M-Pesa</strong>
                      <small>Simulated M-Pesa payment</small>
                    </span>
                  </label>

                  <label className={paymentMethod === "CARD" ? "chosen" : ""}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="CARD"
                      checked={paymentMethod === "CARD"}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                    />
                    <span>
                      <strong>Card</strong>
                      <small>Simulated card payment</small>
                    </span>
                  </label>

                  <label className={paymentMethod === "CASH" ? "chosen" : ""}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="CASH"
                      checked={paymentMethod === "CASH"}
                      onChange={(event) => {
                        setPaymentMethod(event.target.value);
                        setDemoPin("");
                      }}
                    />
                    <span>
                      <strong>Cash on Delivery</strong>
                      <small>Pay when your order is delivered</small>
                    </span>
                  </label>
                </div>

                {paymentMethod !== "CASH" && (
                  <div className="checkout-field demo-pin-field">
                    <label htmlFor="demoPin">Demonstration PIN *</label>
                    <input
                      id="demoPin"
                      type="password"
                      inputMode="numeric"
                      maxLength="4"
                      placeholder="Enter 1234 or 0000"
                      value={demoPin}
                      onChange={(event) =>
                        setDemoPin(event.target.value.replace(/\D/g, ""))
                      }
                      required
                    />
                    <small>
                      Demo only: 1234 succeeds; 0000 simulates a decline.
                      No real payment is made.
                    </small>
                  </div>
                )}
              </section>
            </>
          ) : (
            <section className="checkout-section payment-retry-section">
              <h2>Payment not completed</h2>
              <p>
                Your order has already been created. Retry payment below
                using the same order. Do not create another order.
              </p>

              <div className="checkout-field">
                <label htmlFor="retryMethod">Payment Method</label>
                <select
                  id="retryMethod"
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                >
                  <option value="MPESA">M-Pesa</option>
                  <option value="CARD">Card</option>
                  <option value="CASH">Cash on Delivery</option>
                </select>
              </div>

              {paymentMethod !== "CASH" && (
                <div className="checkout-field">
                  <label htmlFor="retryPin">Demonstration PIN</label>
                  <input
                    id="retryPin"
                    type="password"
                    inputMode="numeric"
                    maxLength="4"
                    value={demoPin}
                    onChange={(event) =>
                      setDemoPin(event.target.value.replace(/\D/g, ""))
                    }
                    placeholder="Enter 1234 or 0000"
                  />
                </div>
              )}
            </section>
          )}

          {error && <div className="checkout-error">{error}</div>}

          {paymentError && (
            <div className="checkout-error">{paymentError}</div>
          )}

          <button
            type="submit"
            className="place-order-button"
            disabled={submitting}
          >
            {submitting
              ? "Processing..."
              : orderId
                ? "Retry Payment"
                : "Place Order"}
          </button>

          <Link to="/cart" className="checkout-back-link">
            Return to Cart
          </Link>
        </form>

        <aside className="checkout-summary">
          <h2>Order Summary</h2>

          {items.map((item) => {
            const variant = item.variant;
            const product = variant?.product;

            const unitPrice =
              variant?.priceOverride != null
                ? Number(variant.priceOverride)
                : Number(product?.price || 0);

            return (
              <div className="checkout-summary-item" key={item.id}>
                <div>
                  <strong>{product?.name || "Product"}</strong>
                  <small>Quantity: {item.quantity}</small>
                </div>
                <span>
                  {formatPrice(unitPrice * Number(item.quantity))}
                </span>
              </div>
            );
          })}

          <div className="checkout-total-row">
            <span>Subtotal</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>

          <div className="checkout-total-row">
            <span>Delivery</span>
            <span>Free</span>
          </div>

          <div className="checkout-grand-total">
            <span>Total</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>

          <small className="checkout-summary-note">
            Delivery fee is currently zero according to the store's
            order calculation.
          </small>
        </aside>
      </div>
    </main>
  );
}

export default Checkout;
