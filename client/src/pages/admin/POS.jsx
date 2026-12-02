
import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../services/api";

const formatKES = (amount) =>
  `KES ${Number(amount || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getSaleItems = (sale) =>
  sale?.items || sale?.saleItems || [];

function POS() {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [cart, setCart] = useState([]);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [amountTendered, setAmountTendered] = useState("");
  const [mpesaReference, setMpesaReference] = useState("");

  const [selectedSale, setSelectedSale] = useState(null);
  const [receiptSale, setReceiptSale] = useState(null);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showCart, setShowCart] = useState(true);

  const loadProducts = useCallback(async () => {
    const response = await api.get("/api/products");

    const data = response.data;
    const productList = Array.isArray(data)
      ? data
      : data.products || [];

    setProducts(productList);
  }, []);

  const loadSales = useCallback(async () => {
    const response = await api.get("/api/pos/sales");

    const data = response.data;
    const saleList = Array.isArray(data)
      ? data
      : data.sales || [];

    setSales(saleList);
  }, []);

  const loadPOSData = useCallback(async () => {
    setError("");

    try {
      await Promise.all([loadProducts(), loadSales()]);
    } catch (err) {
      console.error("POS loading error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load POS data. Check your backend and API routes."
      );
    } finally {
      setLoading(false);
    }
  }, [loadProducts, loadSales]);

  useEffect(() => {
    loadPOSData();
  }, [loadPOSData]);

  const categories = useMemo(() => {
    const names = products
      .map((product) => product.category?.name)
      .filter(Boolean);

    return ["ALL", ...new Set(names)];
  }, [products]);

  const variants = useMemo(() => {
    return products.flatMap((product) =>
      (product.variants || []).map((variant) => ({
        ...variant,
        productId: product.id,
        productName: product.name,
        categoryName: product.category?.name || "Uncategorised",
        description: product.description || "",
        images: product.images || [],
        sellingPrice: Number(
          variant.priceOverride ?? product.price ?? 0
        ),
        stockQuantity: Number(variant.stockQuantity || 0),
      }))
    );
  }, [products]);

  const filteredVariants = useMemo(() => {
    const term = search.trim().toLowerCase();

    return variants.filter((variant) => {
      const matchesSearch =
        !term ||
        variant.productName.toLowerCase().includes(term) ||
        String(variant.sku || "").toLowerCase().includes(term) ||
        String(variant.color || "").toLowerCase().includes(term) ||
        String(variant.size || "").toLowerCase().includes(term);

      const matchesCategory =
        categoryFilter === "ALL" ||
        variant.categoryName === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [variants, search, categoryFilter]);

  const cartTotal = useMemo(
    () =>
      cart.reduce(
        (total, item) => total + item.price * item.quantity,
        0
      ),
    [cart]
  );

  const totalItems = useMemo(
    () => cart.reduce((total, item) => total + item.quantity, 0),
    [cart]
  );

  const change =
    paymentMethod === "CASH"
      ? Math.max(0, Number(amountTendered || 0) - cartTotal)
      : 0;

  const addToCart = (variant) => {
    setError("");
    setSuccess("");

    if (variant.stockQuantity < 1) {
      setError("This product is currently out of stock.");
      return;
    }

    setCart((current) => {
      const existing = current.find(
        (item) => item.variantId === variant.id
      );

      if (existing) {
        if (existing.quantity >= variant.stockQuantity) {
          setError("You cannot add more than the available stock.");
          return current;
        }

        return current.map((item) =>
          item.variantId === variant.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...current,
        {
          variantId: variant.id,
          productName: variant.productName,
          sku: variant.sku,
          size: variant.size,
          color: variant.color,
          price: variant.sellingPrice,
          stockQuantity: variant.stockQuantity,
          quantity: 1,
        },
      ];
    });

    setShowCart(true);
  };

  const updateQuantity = (variantId, value) => {
    const quantity = Number(value);

    if (!Number.isInteger(quantity) || quantity < 1) {
      return;
    }

    setCart((current) =>
      current.map((item) =>
        item.variantId === variantId
          ? {
              ...item,
              quantity: Math.min(quantity, item.stockQuantity),
            }
          : item
      )
    );
  };

  const removeFromCart = (variantId) => {
    setCart((current) =>
      current.filter((item) => item.variantId !== variantId)
    );
  };

  const clearCart = () => {
    setCart([]);
    setAmountTendered("");
    setMpesaReference("");
    setError("");
  };

  const completeSale = async () => {
    setError("");
    setSuccess("");

    if (!cart.length) {
      setError("Add at least one product before completing a sale.");
      return;
    }

    if (
      paymentMethod === "CASH" &&
      Number(amountTendered) < cartTotal
    ) {
      setError("The amount received is less than the sale total.");
      return;
    }

    if (
      paymentMethod === "CASH" &&
      (!Number.isFinite(Number(amountTendered)) ||
        Number(amountTendered) <= 0)
    ) {
      setError("Enter a valid cash amount.");
      return;
    }

    if (
      paymentMethod === "MPESA" &&
      !mpesaReference.trim()
    ) {
      setError("Enter the simulated M-Pesa reference.");
      return;
    }

    const payload = {
      paymentMethod,
      items: cart.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    };

    if (paymentMethod === "CASH") {
      payload.amountTendered = Number(amountTendered);
    }

    if (paymentMethod === "MPESA") {
      payload.mpesaReference = mpesaReference.trim();
    }

    try {
      setProcessing(true);

      const response = await api.post(
        "/api/pos/sales",
        payload
      );

      const createdSale = response.data.sale;

      setCart([]);
      setAmountTendered("");
      setMpesaReference("");

      setSuccess(
        response.data.message || "Sale completed successfully."
      );

      await loadPOSData();

      if (createdSale?.id) {
        setReceiptSale(createdSale);
      }
    } catch (err) {
      console.error("POS sale error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to complete the sale. Please try again."
      );
    } finally {
      setProcessing(false);
    }
  };

  const viewSale = async (sale) => {
    setError("");

    try {
      const response = await api.get(
        `/api/pos/sales/${sale.id}`
      );

      setSelectedSale(response.data.sale || response.data);
    } catch (err) {
      console.error("Sale details error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to retrieve sale details."
      );
    }
  };

  const voidSale = async (sale) => {
    if (sale.status !== "COMPLETED") {
      setError("Only completed sales can be voided.");
      return;
    }

    const reason = window.prompt(
      "Enter the reason for voiding this sale:"
    );

    if (!reason || !reason.trim()) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to void this sale? The stock will be restored."
    );

    if (!confirmed) return;

    try {
      setProcessing(true);
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/api/pos/sales/${sale.id}/void`,
        { reason: reason.trim() }
      );

      setSuccess(
        response.data.message || "Sale voided successfully."
      );

      setSelectedSale(null);
      await loadPOSData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to void this sale."
      );
    } finally {
      setProcessing(false);
    }
  };

  const printReceipt = (sale) => {
    setReceiptSale(sale);

    setTimeout(() => {
      window.print();
    }, 300);
  };

  if (loading) {
    return (
      <div className="admin-page-content">
        <p>Loading Point of Sale...</p>
      </div>
    );
  }

  return (
    <div className="admin-page-content pos-page">
      <div className="admin-page-heading">
        <div>
          <h1>Point of Sale</h1>
          <p>Manage walk-in customer purchases and payments.</p>
        </div>

        <button
          type="button"
          className="admin-secondary-button"
          onClick={loadPOSData}
          disabled={processing}
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="admin-error-message">
          {error}
        </div>
      )}

      {success && (
        <div className="admin-success-message">
          {success}
        </div>
      )}

      <div className="pos-summary">
        <div className="pos-summary-card">
          <span>Available variants</span>
          <strong>{variants.length}</strong>
        </div>

        <div className="pos-summary-card">
          <span>Items in current sale</span>
          <strong>{totalItems}</strong>
        </div>

        <div className="pos-summary-card">
          <span>Current sale total</span>
          <strong>{formatKES(cartTotal)}</strong>
        </div>

        <div className="pos-summary-card">
          <span>Recent transactions loaded</span>
          <strong>{sales.length}</strong>
        </div>
      </div>

      <div className="pos-layout">
        <section className="pos-products">
          <div className="pos-section-heading">
            <div>
              <h2>Product Catalogue</h2>
              <p>Select a product to add it to the sale.</p>
            </div>
          </div>

          <div className="pos-filters">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search product, SKU, size or colour..."
            />

            <select
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value)
              }
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category === "ALL" ? "All categories" : category}
                </option>
              ))}
            </select>
          </div>

          <div className="pos-product-grid">
            {filteredVariants.map((variant) => {
              const image =
                variant.images[0]?.url ||
                variant.images[0]?.imageUrl ||
                null;

              return (
                <button
                  type="button"
                  className="pos-product-card"
                  key={variant.id}
                  onClick={() => addToCart(variant)}
                  disabled={variant.stockQuantity < 1}
                >
                  {image ? (
                    <img
                      className="pos-product-image"
                      src={image}
                      alt={variant.productName}
                    />
                  ) : (
                    <div className="pos-product-image-placeholder">
                      EG
                    </div>
                  )}

                  <strong>{variant.productName}</strong>

                  <span>{variant.sku}</span>

                  <span>
                    {variant.size || "No size"} ·{" "}
                    {variant.color || "No colour"}
                  </span>

                  <strong className="pos-product-price">
                    {formatKES(variant.sellingPrice)}
                  </strong>

                  <small>
                    {variant.stockQuantity > 0
                      ? `${variant.stockQuantity} available`
                      : "Out of stock"}
                  </small>
                </button>
              );
            })}
          </div>

          {filteredVariants.length === 0 && (
            <div className="admin-empty-state">
              <p>No matching product variants found.</p>
              <small>
                Check that the product is active and has variants.
              </small>
            </div>
          )}
        </section>

        <section className="pos-checkout">
          <div className="pos-section-heading">
            <div>
              <h2>Current Sale</h2>
              <p>{totalItems} item(s) selected</p>
            </div>

            <button
              type="button"
              className="pos-text-button"
              onClick={clearCart}
              disabled={!cart.length || processing}
            >
              Clear cart
            </button>
          </div>

          {cart.length === 0 ? (
            <div className="pos-empty">
              <p>Your cart is empty.</p>
              <small>Select products from the catalogue.</small>
            </div>
          ) : (
            <div className="pos-cart-items">
              {cart.map((item) => (
                <div
                  className="pos-cart-item"
                  key={item.variantId}
                >
                  <div>
                    <strong>{item.productName}</strong>
                    <small>SKU: {item.sku}</small>
                    <small>
                      {item.size || "No size"} ·{" "}
                      {item.color || "No colour"}
                    </small>
                    <small>{formatKES(item.price)} each</small>
                  </div>

                  <input
                    aria-label={`Quantity for ${item.productName}`}
                    type="number"
                    min="1"
                    max={item.stockQuantity}
                    value={item.quantity}
                    onChange={(event) =>
                      updateQuantity(
                        item.variantId,
                        event.target.value
                      )
                    }
                  />

                  <div className="pos-cart-item-actions">
                    <strong>
                      {formatKES(item.price * item.quantity)}
                    </strong>

                    <button
                      type="button"
                      onClick={() =>
                        removeFromCart(item.variantId)
                      }
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pos-total">
            <span>Sale total</span>
            <strong>{formatKES(cartTotal)}</strong>
          </div>

          <label htmlFor="pos-payment-method">
            Payment method
          </label>

          <select
            id="pos-payment-method"
            value={paymentMethod}
            onChange={(event) => {
              setPaymentMethod(event.target.value);
              setAmountTendered("");
              setMpesaReference("");
            }}
          >
            <option value="CASH">Cash</option>
            <option value="MPESA">Simulated M-Pesa</option>
          </select>

          {paymentMethod === "CASH" && (
            <>
              <label htmlFor="pos-amount-tendered">
                Amount received (KES)
              </label>

              <input
                id="pos-amount-tendered"
                type="number"
                min={cartTotal}
                step="0.01"
                value={amountTendered}
                onChange={(event) =>
                  setAmountTendered(event.target.value)
                }
                placeholder="Enter cash received"
              />

              <div className="pos-change">
                <span>Change due</span>
                <strong>{formatKES(change)}</strong>
              </div>
            </>
          )}

          {paymentMethod === "MPESA" && (
            <>
              <label htmlFor="pos-mpesa-reference">
                Simulated M-Pesa reference
              </label>

              <input
                id="pos-mpesa-reference"
                type="text"
                value={mpesaReference}
                onChange={(event) =>
                  setMpesaReference(event.target.value)
                }
                placeholder="Enter demo transaction reference"
              />

              <small className="pos-payment-note">
                Academic demonstration only. No real Safaricom
                payment is processed.
              </small>
            </>
          )}

          <button
            type="button"
            className="pos-complete"
            onClick={completeSale}
            disabled={processing || cart.length === 0}
          >
            {processing ? "Processing sale..." : "Complete Sale"}
          </button>
        </section>
      </div>

      <section className="pos-recent-sales">
        <div className="pos-section-heading">
          <div>
            <h2>Recent Transactions</h2>
            <p>Review, inspect and manage recorded sales.</p>
          </div>
        </div>

        {sales.length === 0 ? (
          <div className="admin-empty-state">
            <p>No sales recorded yet.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Sale Number</th>
                  <th>Date</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {sales.map((sale) => (
                  <tr key={sale.id}>
                    <td>
                      {sale.saleNumber || sale.id}
                    </td>

                    <td>
                      {sale.createdAt
                        ? new Date(sale.createdAt).toLocaleString()
                        : "—"}
                    </td>

                    <td>{sale.paymentMethod || "—"}</td>

                    <td>
                      <span
                        className={`order-status status-${String(
                          sale.status || "pending"
                        ).toLowerCase()}`}
                      >
                        {sale.status || "UNKNOWN"}
                      </span>
                    </td>

                    <td>
                      {formatKES(
                        sale.totalAmount ?? sale.total ?? 0
                      )}
                    </td>

                    <td>
                      <div className="pos-sale-actions">
                        <button
                          type="button"
                          onClick={() => viewSale(sale)}
                        >
                          View
                        </button>

                        <button
                          type="button"
                          onClick={() => printReceipt(sale)}
                        >
                          Print
                        </button>

                        {sale.status === "COMPLETED" && (
                          <button
                            type="button"
                            className="pos-void-button"
                            onClick={() => voidSale(sale)}
                            disabled={processing}
                          >
                            Void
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
      </section>

      {selectedSale && (
        <div
          className="order-modal-overlay"
          onClick={() => setSelectedSale(null)}
        >
          <div
            className="order-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="order-modal-header">
              <div>
                <h2>Sale Details</h2>
                <p>
                  {selectedSale.saleNumber || selectedSale.id}
                </p>
              </div>

              <button
                type="button"
                className="order-modal-close"
                onClick={() => setSelectedSale(null)}
              >
                ×
              </button>
            </div>

            <div className="order-detail-grid">
              <div>
                <span>Sale date</span>
                <strong>
                  {selectedSale.createdAt
                    ? new Date(
                        selectedSale.createdAt
                      ).toLocaleString()
                    : "—"}
                </strong>
              </div>

              <div>
                <span>Payment method</span>
                <strong>
                  {selectedSale.paymentMethod || "—"}
                </strong>
              </div>

              <div>
                <span>Status</span>
                <strong>{selectedSale.status || "—"}</strong>
              </div>

              <div>
                <span>Total amount</span>
                <strong>
                  {formatKES(
                    selectedSale.totalAmount ??
                      selectedSale.total
                  )}
                </strong>
              </div>
            </div>

            <h3 className="order-items-heading">Items sold</h3>

            {getSaleItems(selectedSale).map((item, index) => (
              <div
                className="order-item-row"
                key={item.id || index}
              >
                <div>
                  <strong>
                    {item.productName ||
                      item.variant?.product?.name ||
                      item.product?.name ||
                      "Product"}
                  </strong>

                  <small>
                    SKU: {item.sku || item.variant?.sku || "—"}
                  </small>

                  <small>
                    Quantity: {item.quantity}
                  </small>
                </div>

                <strong>
                  {formatKES(
                    item.subtotal ??
                      Number(item.unitPrice || item.price || 0) *
                        Number(item.quantity || 0)
                  )}
                </strong>
              </div>
            ))}

            <div className="order-total-breakdown">
              <p className="order-grand-total">
                <span>Total</span>
                <strong>
                  {formatKES(
                    selectedSale.totalAmount ??
                      selectedSale.total
                  )}
                </strong>
              </p>
            </div>

            <div className="order-modal-footer">
              <button
                type="button"
                className="admin-secondary-button"
                onClick={() => printReceipt(selectedSale)}
              >
                Print Receipt
              </button>

              <button
                type="button"
                className="admin-primary-button"
                onClick={() => setSelectedSale(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {receiptSale && (
        <div className="pos-print-area">
          <div className="pos-receipt">
            <h2>EASY GIKOMBA</h2>
            <p>SALES RECEIPT</p>
            <hr />

            <p>
              Receipt:{" "}
              {receiptSale.saleNumber || receiptSale.id}
            </p>

            <p>
              Date:{" "}
              {receiptSale.createdAt
                ? new Date(
                    receiptSale.createdAt
                  ).toLocaleString()
                : new Date().toLocaleString()}
            </p>

            <p>
              Payment: {receiptSale.paymentMethod || paymentMethod}
            </p>

            <hr />

            {getSaleItems(receiptSale).map((item, index) => (
              <div key={item.id || index}>
                <p>
                  {item.productName ||
                    item.variant?.product?.name ||
                    item.product?.name ||
                    "Product"}
                </p>

                <p>
                  {item.quantity} ×{" "}
                  {formatKES(item.unitPrice || item.price)}{" "}
                  ={" "}
                  {formatKES(
                    item.subtotal ??
                      Number(item.unitPrice || item.price || 0) *
                        Number(item.quantity || 0)
                  )}
                </p>
              </div>
            ))}

            <hr />

            <h3>
              TOTAL:{" "}
              {formatKES(
                receiptSale.totalAmount ??
                  receiptSale.total ??
                  cartTotal
              )}
            </h3>

            {receiptSale.amountTendered != null && (
              <p>
                Amount received:{" "}
                {formatKES(receiptSale.amountTendered)}
              </p>
            )}

            {receiptSale.change != null && (
              <p>Change: {formatKES(receiptSale.change)}</p>
            )}

            <hr />
            <p>Thank you for shopping with us!</p>
            <p>Easy Gikomba</p>
          </div>
        </div>
      )}

      <style>
        {`
          @media print {
            body * {
              visibility: hidden !important;
            }

            .pos-print-area,
            .pos-print-area * {
              visibility: visible !important;
            }

            .pos-print-area {
              display: block !important;
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
            }

            .pos-receipt {
              width: 75mm;
              margin: 0 auto;
              padding: 8mm;
              color: #000;
              background: #fff;
              font-family: monospace;
              font-size: 12px;
            }

            .pos-receipt h2,
            .pos-receipt h3,
            .pos-receipt > p {
              text-align: center;
            }

            .pos-receipt hr {
              border: 0;
              border-top: 1px dashed #000;
              margin: 10px 0;
            }
          }

          .pos-print-area {
            display: none;
          }
        `}
      </style>
    </div>
  );
}

export default POS;
