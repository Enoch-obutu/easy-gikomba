
import { useEffect, useMemo, useState } from "react";
import API from "../../services/api";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminHeader from "../../components/admin/AdminHeader";

function Inventory() {
  const [products, setProducts] = useState([]);
  const [selectedVariantId, setSelectedVariantId] = useState("");

  const [operation, setOperation] = useState("restock");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");

  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Load products together with their variants.
  const loadProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/api/products");
      const data = response.data.data ?? response.data;

      setProducts(data.products || []);
    } catch (err) {
      console.error("Inventory products error:", err);
      setError(
        err.response?.data?.message ||
        "Could not load products and variants."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  // Flatten products and variants for the selector.
  const variants = useMemo(() => {
    return products.flatMap((product) =>
      (product.variants || []).map((variant) => ({
        ...variant,
        productName: product.name,
        productPrice: product.price,
      }))
    );
  }, [products]);

  const selectedVariant = variants.find(
    (variant) => variant.id === selectedVariantId
  );

  // Load movement history for the selected variant.
  const loadHistory = async (variantId) => {
    if (!variantId) {
      setHistory(null);
      return;
    }

    try {
      setHistoryLoading(true);

      const response = await API.get(
        `/api/inventory/${variantId}/history`
      );

      setHistory(response.data);
    } catch (err) {
      console.error("Inventory history error:", err);
      setHistory(null);
      setError(
        err.response?.data?.message ||
        "Could not retrieve stock movement history."
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleVariantChange = (event) => {
    const variantId = event.target.value;

    setSelectedVariantId(variantId);
    setHistory(null);
    setMessage("");
    setError("");

    if (variantId) {
      loadHistory(variantId);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!selectedVariantId) {
      setError("Please select a product variant.");
      return;
    }

    if (quantity === "" || !Number.isInteger(Number(quantity))) {
      setError("Please enter a valid whole number.");
      return;
    }

    if (operation === "restock" && Number(quantity) <= 0) {
      setError("Restock quantity must be greater than zero.");
      return;
    }

    if (operation === "adjust" && Number(quantity) < 0) {
      setError("Stock quantity cannot be negative.");
      return;
    }

    if (!note.trim()) {
      setError("Please provide a reason or note.");
      return;
    }

    try {
      setSaving(true);

      let response;

      if (operation === "restock") {
        response = await API.post(
          `/api/inventory/${selectedVariantId}/restock`,
          {
            quantity: Number(quantity),
            note: note.trim(),
          }
        );
      } else {
        response = await API.patch(
          `/api/inventory/${selectedVariantId}/adjust`,
          {
            newStockQuantity: Number(quantity),
            note: note.trim(),
          }
        );
      }

      setMessage(
        response.data.message || "Inventory updated successfully."
      );

      setQuantity("");
      setNote("");

      await loadProducts();
      await loadHistory(selectedVariantId);
    } catch (err) {
      console.error("Inventory update error:", err);

      setError(
        err.response?.data?.message ||
        "Could not update inventory."
      );
    } finally {
      setSaving(false);
    }
  };

  const money = (amount) =>
    `KES ${Number(amount || 0).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const movementLabel = (type) => {
    const labels = {
      RESTOCK: "Stock received",
      POS_SALE: "POS sale",
      ONLINE_SALE: "Online sale",
      RETURN: "Returned stock",
      ADJUSTMENT: "Stock adjustment",
      DAMAGE: "Damaged stock",
    };

    return labels[type] || type;
  };

  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <AdminHeader />

        <section className="admin-dashboard-content">
          <div className="admin-welcome">
            <div>
              <h1>Inventory Management</h1>
              <p>
                Manage stock levels, replenishment and inventory
                movement history.
              </p>
            </div>
          </div>

          {loading && (
            <p className="dashboard-message">
              Loading inventory...
            </p>
          )}

          {message && (
            <div className="inventory-success">
              {message}
            </div>
          )}

          {error && (
            <div className="inventory-error">
              {error}
            </div>
          )}

          {!loading && (
            <>
              {/* Inventory overview */}
              <div className="admin-stats-grid">
                <div className="admin-stat-card">
                  <span>Total variants</span>
                  <h2>{variants.length}</h2>
                  <small>Registered product variants</small>
                </div>

                <div className="admin-stat-card">
                  <span>Total stock units</span>
                  <h2>
                    {variants.reduce(
                      (total, variant) =>
                        total + Number(variant.stockQuantity || 0),
                      0
                    )}
                  </h2>
                  <small>Units currently available</small>
                </div>

                <div className="admin-stat-card">
                  <span>Out of stock</span>
                  <h2>
                    {variants.filter(
                      (variant) => Number(variant.stockQuantity) === 0
                    ).length}
                  </h2>
                  <small>Variants with zero stock</small>
                </div>

                <div className="admin-stat-card">
                  <span>Low stock</span>
                  <h2>
                    {variants.filter(
                      (variant) =>
                        Number(variant.stockQuantity) > 0 &&
                        Number(variant.stockQuantity) <= 3
                    ).length}
                  </h2>
                  <small>Variants with 1–3 units</small>
                </div>
              </div>

              {/* Stock management form */}
              <section className="admin-panel inventory-form-panel">
                <h2>Stock Management</h2>
                <p>
                  Select a product variant and choose the inventory
                  operation you want to perform.
                </p>

                <form onSubmit={handleSubmit}>
                  <div className="inventory-form-grid">
                    <label>
                      Product variant
                      <select
                        value={selectedVariantId}
                        onChange={handleVariantChange}
                        required
                      >
                        <option value="">Select a variant</option>

                        {variants.map((variant) => (
                          <option
                            key={variant.id}
                            value={variant.id}
                          >
                            {variant.productName} —{" "}
                            {variant.size || "No size"} /{" "}
                            {variant.color || "No colour"} —{" "}
                            {variant.sku || "No SKU"}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Operation
                      <select
                        value={operation}
                        onChange={(event) => {
                          setOperation(event.target.value);
                          setQuantity("");
                        }}
                      >
                        <option value="restock">Receive stock</option>
                        <option value="adjust">Adjust stock count</option>
                      </select>
                    </label>
                  </div>

                  {selectedVariant && (
                    <div className="inventory-current-stock">
                      <div>
                        <span>Selected product</span>
                        <strong>
                          {selectedVariant.productName}
                        </strong>
                      </div>

                      <div>
                        <span>SKU</span>
                        <strong>
                          {selectedVariant.sku || "Not assigned"}
                        </strong>
                      </div>

                      <div>
                        <span>Current stock</span>
                        <strong>
                          {selectedVariant.stockQuantity} units
                        </strong>
                      </div>

                      <div>
                        <span>Acquisition cost</span>
                        <strong>
                          {selectedVariant.costPrice != null
                            ? money(selectedVariant.costPrice)
                            : "Not recorded"}
                        </strong>
                      </div>
                    </div>
                  )}

                  <label className="inventory-field">
                    {operation === "restock"
                      ? "Quantity to receive"
                      : "New physical stock quantity"}

                    <input
                      type="number"
                      min={operation === "restock" ? "1" : "0"}
                      step="1"
                      value={quantity}
                      onChange={(event) =>
                        setQuantity(event.target.value)
                      }
                      placeholder={
                        operation === "restock"
                          ? "Enter quantity to add"
                          : "Enter the actual stock count"
                      }
                      required
                    />
                  </label>

                  <label className="inventory-field">
                    {operation === "restock"
                      ? "Receipt note"
                      : "Adjustment reason"}

                    <textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder={
                        operation === "restock"
                          ? "e.g. New stock purchased from supplier"
                          : "e.g. Physical stock count correction"
                      }
                      rows="3"
                      required
                    />
                  </label>

                  <button
                    type="submit"
                    className="inventory-submit-button"
                    disabled={saving || !selectedVariantId}
                  >
                    {saving
                      ? "Processing..."
                      : operation === "restock"
                      ? "Receive Stock"
                      : "Save Stock Adjustment"}
                  </button>
                </form>
              </section>

              {/* Inventory listing */}
              <section className="admin-panel inventory-table-panel">
                <h2>Current Inventory</h2>

                <div className="inventory-table-wrapper">
                  <table className="inventory-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Size</th>
                        <th>Colour</th>
                        <th>Stock</th>
                        <th>Cost Price</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {variants.map((variant) => (
                        <tr key={variant.id}>
                          <td>{variant.productName}</td>
                          <td>{variant.sku || "—"}</td>
                          <td>{variant.size || "—"}</td>
                          <td>{variant.color || "—"}</td>
                          <td>{variant.stockQuantity}</td>
                          <td>
                            {variant.costPrice != null
                              ? money(variant.costPrice)
                              : "Not recorded"}
                          </td>
                          <td>
                            <span
                              className={
                                Number(variant.stockQuantity) === 0
                                  ? "inventory-status out"
                                  : Number(variant.stockQuantity) <= 3
                                  ? "inventory-status low"
                                  : "inventory-status available"
                              }
                            >
                              {Number(variant.stockQuantity) === 0
                                ? "Out of stock"
                                : Number(variant.stockQuantity) <= 3
                                ? "Low stock"
                                : "Available"}
                            </span>
                          </td>
                        </tr>
                      ))}

                      {variants.length === 0 && (
                        <tr>
                          <td colSpan="7">
                            No product variants found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Movement history */}
              <section className="admin-panel inventory-history-panel">
                <h2>Stock Movement History</h2>
                <p>
                  Select a variant above to view its inventory history.
                </p>

                {historyLoading && (
                  <p>Loading movement history...</p>
                )}

                {history && (
                  <>
                    <div className="inventory-history-summary">
                      <div>
                        <span>Product</span>
                        <strong>{history.product}</strong>
                      </div>

                      <div>
                        <span>SKU</span>
                        <strong>{history.sku || "—"}</strong>
                      </div>

                      <div>
                        <span>Current stock</span>
                        <strong>{history.currentStock} units</strong>
                      </div>

                      <div>
                        <span>Movements</span>
                        <strong>{history.movementCount}</strong>
                      </div>
                    </div>

                    <div className="inventory-table-wrapper">
                      <table className="inventory-table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Movement</th>
                            <th>Quantity</th>
                            <th>Note</th>
                          </tr>
                        </thead>

                        <tbody>
                          {history.movements.map((movement) => (
                            <tr key={movement.id}>
                              <td>
                                {new Date(
                                  movement.createdAt
                                ).toLocaleString("en-KE")}
                              </td>

                              <td>
                                {movementLabel(movement.type)}
                              </td>

                              <td>{movement.quantity}</td>

                              <td>{movement.note || "—"}</td>
                            </tr>
                          ))}

                          {history.movements.length === 0 && (
                            <tr>
                              <td colSpan="4">
                                No stock movements recorded.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export default Inventory;
