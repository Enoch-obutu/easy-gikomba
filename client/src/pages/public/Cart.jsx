
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import "./Cart.css";

function formatPrice(price) {
  return `KES ${Number(price || 0).toLocaleString("en-KE")}`;
}

function Cart() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingItem, setUpdatingItem] = useState(null);

  const loadCart = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/api/cart");

      setCart(response.data.cart || null);
    } catch (err) {
      console.error("Cart loading error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load your shopping cart."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      navigate("/login", {
        state: { from: "/cart" },
      });
      return;
    }

    if (user.role !== "CUSTOMER") {
      navigate("/admin");
      return;
    }

    loadCart();
  }, [user, navigate, loadCart]);

  async function updateQuantity(itemId, quantity) {
    if (quantity < 1) return;

    try {
      setUpdatingItem(itemId);
      setError("");

      await API.patch(`/api/cart/${itemId}`, {
        quantity,
      });

      await loadCart();
    } catch (err) {
      console.error("Cart update error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to update the cart quantity."
      );
    } finally {
      setUpdatingItem(null);
    }
  }

  async function removeItem(itemId) {
    try {
      setUpdatingItem(itemId);
      setError("");

      await API.delete(`/api/cart/${itemId}`);

      await loadCart();
    } catch (err) {
      console.error("Remove cart item error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to remove this item."
      );
    } finally {
      setUpdatingItem(null);
    }
  }

  if (!user || user.role !== "CUSTOMER") {
    return (
      <main className="cart-container">
        <p>Opening your shopping cart...</p>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="cart-container">
        <p>Loading your cart...</p>
      </main>
    );
  }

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

  return (
    <main className="cart-container">
      <div className="cart-heading">
        <div>
          <span className="cart-eyebrow">EASY GIKOMBA</span>
          <h1>Shopping Cart</h1>
          <p>Review your selected products before checkout.</p>
        </div>

        <Link to="/shop" className="continue-shopping">
          Continue Shopping
        </Link>
      </div>

      {error && (
        <div className="cart-error">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <section className="empty-cart">
          <h2>Your cart is empty</h2>
          <p>
            You haven't added any products to your shopping cart yet.
          </p>
          <Link to="/shop" className="cart-shop-button">
            Explore Products
          </Link>
        </section>
      ) : (
        <div className="cart-layout">
          <section className="cart-items">
            {items.map((item) => {
              const variant = item.variant;
              const product = variant?.product;

              const image = product?.images?.[0]?.imageUrl;

              const unitPrice =
                variant?.priceOverride != null
                  ? Number(variant.priceOverride)
                  : Number(product?.price || 0);

              const itemTotal =
                unitPrice * Number(item.quantity || 0);

              const variantDetails = [
                variant?.size,
                variant?.color,
              ].filter(Boolean);

              return (
                <article className="cart-item" key={item.id}>
                  <div className="cart-item-image">
                    {image ? (
                      <img
                        src={image}
                        alt={product?.name || "Product"}
                      />
                    ) : (
                      <div className="cart-no-image">
                        EASY GIKOMBA
                      </div>
                    )}
                  </div>

                  <div className="cart-item-details">
                    <span className="cart-item-category">
                      {product?.category?.name || "Fashion"}
                    </span>

                    <h3>{product?.name || "Product"}</h3>

                    {variantDetails.length > 0 && (
                      <p>
                        {variantDetails.join(" / ")}
                      </p>
                    )}

                    <span className="cart-item-price">
                      {formatPrice(unitPrice)}
                    </span>

                    <div className="cart-quantity-controls">
                      <button
                        type="button"
                        disabled={
                          updatingItem === item.id ||
                          Number(item.quantity) <= 1
                        }
                        onClick={() =>
                          updateQuantity(
                            item.id,
                            Number(item.quantity) - 1
                          )
                        }
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>

                      <span>{item.quantity}</span>

                      <button
                        type="button"
                        disabled={updatingItem === item.id}
                        onClick={() =>
                          updateQuantity(
                            item.id,
                            Number(item.quantity) + 1
                          )
                        }
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="remove-cart-item"
                      disabled={updatingItem === item.id}
                      onClick={() => removeItem(item.id)}
                    >
                      Remove
                    </button>
                  </div>

                  <div className="cart-item-total">
                    {formatPrice(itemTotal)}
                  </div>
                </article>
              );
            })}
          </section>

          <aside className="cart-summary">
            <h2>Order Summary</h2>

            <div className="cart-summary-row">
              <span>Items</span>
              <span>
                {items.reduce(
                  (total, item) =>
                    total + Number(item.quantity || 0),
                  0
                )}
              </span>
            </div>

            <div className="cart-summary-row">
              <span>Subtotal</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>

            <div className="cart-summary-row">
              <span>Delivery</span>
              <span>Calculated at checkout</span>
            </div>

            <div className="cart-summary-total">
              <span>Total</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>

            <button
              type="button"
              className="checkout-button"
              onClick={() =>
                navigate("/checkout")
              }
            >
              Proceed to Checkout
            </button>

            <p className="cart-summary-note">
              Delivery charges, if applicable, will be confirmed
              during checkout.
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}

export default Cart;
