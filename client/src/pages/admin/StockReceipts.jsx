
import { useEffect, useMemo, useState } from "react";
import API from "../../services/api";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminHeader from "../../components/admin/AdminHeader";

const emptyItem = () => ({
  variantId: "",
  quantity: "1",
  unitCost: "",
});

function StockReceipts() {
  const [products, setProducts] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [items, setItems] = useState([emptyItem()]);

  const [supplierName, setSupplierName] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const variants = useMemo(() => {
    return products.flatMap((product) =>
      (product.variants || []).map((variant) => ({
        ...variant,
        productName: product.name,
      }))
    );
  }, [products]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [productResponse, receiptResponse] = await Promise.all([
        API.get("/api/products"),
        API.get("/api/stock-receipts"),
      ]);

      const productData =
        productResponse.data.data ?? productResponse.data;

      const receiptData =
        receiptResponse.data.data ?? receiptResponse.data;

      setProducts(productData.products || []);
      setReceipts(receiptData.receipts || []);
    } catch (err) {
      console.error("Stock receipts loading error:", err);
      setError(
        err.response?.data?.message ||
        "Could not load stock receipt information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateItem = (index, field, value) => {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item
      )
    );
  };

  const addItem = () => {
    setItems((current) => [...current, emptyItem()]);
  };

  const removeItem = (index) => {
    setItems((current) =>
      current.length === 1
        ? current
        : current.filter((_, itemIndex) => itemIndex !== index)
    );
  };

  const estimatedTotal = items.reduce((total, item) => {
    return (
      total +
      Number(item.quantity || 0) * Number(item.unitCost || 0)
    );
  }, 0);

  const money = (amount) =>
    `KES ${Number(amount || 0).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    const invalidItem = items.some(
      (item) =>
        !item.variantId ||
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        !Number.isFinite(Number(item.unitCost)) ||
        Number(item.unitCost) <= 0
    );

    if (invalidItem) {
      setError(
        "Each receipt item needs a variant, positive whole-number quantity and positive unit cost."
      );
      return;
    }

    const variantIds = items.map((item) => item.variantId);

    if (new Set(variantIds).size !== variantIds.length) {
      setError(
        "A variant can only appear once on a receipt. Combine its quantity into one item."
      );
      return;
    }

    const payload = {
      supplierName: supplierName.trim() || undefined,
      reference: reference.trim() || undefined,
      notes: notes.trim() || undefined,
      items: items.map((item) => ({
        variantId: item.variantId,
        quantity: Number(item.quantity),
        unitCost: Number(item.unitCost),
      })),
    };

    try {
      setSaving(true);

      const response = await API.post(
        "/api/stock-receipts",
        payload
      );

      setMessage(
        response.data.message || "Stock receipt recorded successfully."
      );

      setSupplierName("");
      setReference("");
      setNotes("");
      setItems([emptyItem()]);
      setSelectedReceipt(null);

      await loadData();
    } catch (err) {
      console.error("Create stock receipt error:", err);
      setError(
        err.response?.data?.message ||
        "Could not record the stock receipt."
      );
    } finally {
      setSaving(false);
    }
  };

  const viewReceipt = async (receiptId) => {
    setError("");
    setMessage("");

    try {
      const response = await API.get(
        `/api/stock-receipts/${receiptId}`
      );

      const data = response.data.data ?? response.data;
      setSelectedReceipt(data.receipt);
    } catch (err) {
      console.error("Receipt detail error:", err);
      setError(
        err.response?.data?.message ||
        "Could not load receipt details."
      );
    }
  };

  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <AdminHeader />

        <section className="admin-dashboard-content">
          <div className="admin-welcome">
            <div>
              <h1>Stock Receipts</h1>
              <p>
                Record supplier purchases and replenish your store inventory.
              </p>
            </div>
          </div>

          {message && (
            <div className="inventory-success">{message}</div>
          )}

          {error && (
            <div className="inventory-error">{error}</div>
          )}

          {loading ? (
            <p className="dashboard-message">
              Loading stock receipts...
            </p>
          ) : (
            <>
              <section className="admin-panel receipt-form-panel">
                <h2>Record New Stock Receipt</h2>
                <p>
                  Enter the supplier details and the items received.
                </p>

                <form onSubmit={handleSubmit}>
                  <div className="receipt-header-grid">
                    <label>
                      Supplier name
                      <input
                        value={supplierName}
                        onChange={(event) =>
                          setSupplierName(event.target.value)
                        }
                        placeholder="e.g. Gikomba supplier"
                      />
                    </label>

                    <label>
                      Supplier reference
                      <input
                        value={reference}
                        onChange={(event) =>
                          setReference(event.target.value)
                        }
                        placeholder="Invoice or receipt number"
                      />
                    </label>
                  </div>

                  <div className="receipt-items-heading">
                    <h3>Items received</h3>

                    <button
                      type="button"
                      className="receipt-add-button"
                      onClick={addItem}
                    >
                      + Add item
                    </button>
                  </div>

                  {items.map((item, index) => (
                    <div className="receipt-item-row" key={index}>
                      <label>
                        Product variant
                        <select
                          value={item.variantId}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "variantId",
                              event.target.value
                            )
                          }
                          required
                        >
                          <option value="">
                            Select product variant
                          </option>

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
                        Quantity
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "quantity",
                              event.target.value
                            )
                          }
                          required
                        />
                      </label>

                      <label>
                        Unit cost (KES)
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.unitCost}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "unitCost",
                              event.target.value
                            )
                          }
                          placeholder="e.g. 650"
                          required
                        />
                      </label>

                      <button
                        type="button"
                        className="receipt-remove-button"
                        onClick={() => removeItem(index)}
                        disabled={items.length === 1}
                      >
                        Remove
                      </button>
                    </div>
                  ))}

                  <label className="receipt-notes">
                    Notes
                    <textarea
                      rows="3"
                      value={notes}
                      onChange={(event) =>
                        setNotes(event.target.value)
                      }
                      placeholder="Additional details about this purchase..."
                    />
                  </label>

                  <div className="receipt-total">
                    <span>Estimated receipt total</span>
                    <strong>{money(estimatedTotal)}</strong>
                  </div>

                  <button
                    type="submit"
                    className="inventory-submit-button"
                    disabled={saving || variants.length === 0}
                  >
                    {saving
                      ? "Recording receipt..."
                      : "Record Stock Receipt"}
                  </button>

                  {variants.length === 0 && (
                    <p className="dashboard-error">
                      Create at least one product variant before recording
                      a stock receipt.
                    </p>
                  )}
                </form>
              </section>

              <section className="admin-panel receipt-history-panel">
                <h2>Receipt History</h2>

                <div className="inventory-table-wrapper">
                  <table className="inventory-table">
                    <thead>
                      <tr>
                        <th>Receipt number</th>
                        <th>Supplier</th>
                        <th>Reference</th>
                        <th>Total cost</th>
                        <th>Date recorded</th>
                        <th>Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {receipts.map((receipt) => (
                        <tr key={receipt.id}>
                          <td>{receipt.receiptNumber}</td>
                          <td>{receipt.supplierName || "—"}</td>
                          <td>{receipt.reference || "—"}</td>
                          <td>{money(receipt.totalCost)}</td>
                          <td>
                            {new Date(
                              receipt.createdAt
                            ).toLocaleDateString("en-KE")}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="receipt-view-button"
                              onClick={() => viewReceipt(receipt.id)}
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}

                      {receipts.length === 0 && (
                        <tr>
                          <td colSpan="6">
                            No stock receipts recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {selectedReceipt && (
                <section className="admin-panel receipt-detail-panel">
                  <div className="receipt-detail-heading">
                    <div>
                      <h2>Receipt Details</h2>
                      <p>{selectedReceipt.receiptNumber}</p>
                    </div>

                    <button
                      type="button"
                      className="receipt-view-button"
                      onClick={() => setSelectedReceipt(null)}
                    >
                      Close
                    </button>
                  </div>

                  <div className="receipt-detail-summary">
                    <p>
                      <span>Supplier:</span>{" "}
                      <strong>
                        {selectedReceipt.supplierName || "—"}
                      </strong>
                    </p>

                    <p>
                      <span>Reference:</span>{" "}
                      <strong>
                        {selectedReceipt.reference || "—"}
                      </strong>
                    </p>

                    <p>
                      <span>Notes:</span>{" "}
                      <strong>{selectedReceipt.notes || "—"}</strong>
                    </p>

                    <p>
                      <span>Total cost:</span>{" "}
                      <strong>
                        {money(selectedReceipt.totalCost)}
                      </strong>
                    </p>
                  </div>

                  <div className="inventory-table-wrapper">
                    <table className="inventory-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>SKU</th>
                          <th>Quantity</th>
                          <th>Unit cost</th>
                          <th>Line total</th>
                        </tr>
                      </thead>

                      <tbody>
                        {(selectedReceipt.items || []).map((item) => (
                          <tr key={item.id}>
                            <td>
                              {item.variant?.product?.name || "—"}
                            </td>
                            <td>{item.variant?.sku || "—"}</td>
                            <td>{item.quantity}</td>
                            <td>{money(item.unitCost)}</td>
                            <td>
                              {money(
                                Number(item.quantity) *
                                Number(item.unitCost)
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export default StockReceipts;
