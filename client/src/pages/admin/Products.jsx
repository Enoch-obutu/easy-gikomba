
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../../services/api";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminHeader from "../../components/admin/AdminHeader";

const emptyForm = {
  name: "",
  description: "",
  price: "",
  condition: "GOOD",
  categoryId: "",
  isFeatured: false,
};

const emptyVariantForm = {
  sku: "",
  size: "",
  color: "",
  priceOverride: "",
  costPrice: "",
  stockQuantity: "0",
};

function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [currentImageUrl, setCurrentImageUrl] = useState("");
  const [imageUploading, setImageUploading] = useState(false);

  // Variant management state
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [variants, setVariants] = useState([]);
  const [showVariantPanel, setShowVariantPanel] = useState(false);
  const [showVariantForm, setShowVariantForm] = useState(false);
  const [variantForm, setVariantForm] = useState(emptyVariantForm);
  const [editingVariantId, setEditingVariantId] = useState(null);
  const [variantLoading, setVariantLoading] = useState(false);
  const [variantSaving, setVariantSaving] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Load products and categories
  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [productResponse, categoryResponse] = await Promise.all([
        API.get("/api/products/admin/all", {
          params: {
            search: search || undefined,
            categoryId: categoryFilter || undefined,
            status: statusFilter || undefined,
          },
        }),
        API.get("/api/categories"),
      ]);

      setProducts(productResponse.data.products || []);
      setCategories(categoryResponse.data.categories || []);
    } catch (err) {
      console.error("Products loading error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to retrieve products and categories."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, categoryFilter, statusFilter]);

  // Product form
  const openCreateForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setSelectedImage(null);
    setImagePreview("");
    setCurrentImageUrl("");
    setShowForm(true);
    setError("");
    setMessage("");
  };

  const openEditForm = (product) => {
    setForm({
      name: product.name || "",
      description: product.description || "",
      price: String(product.price ?? ""),
      condition: product.condition || "GOOD",
      categoryId: product.categoryId || "",
      isFeatured: Boolean(product.isFeatured),
    });

    setEditingId(product.id);
    setSelectedImage(null);
    setImagePreview("");
    setCurrentImageUrl(product.images?.[0]?.imageUrl || "");
    setShowForm(true);
    setError("");
    setMessage("");
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleImageChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG and WEBP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      let uploadedImageUrl = "";

      if (selectedImage) {
        setImageUploading(true);
        const imageData = new FormData();
        imageData.append("image", selectedImage);

        const uploadResponse = await API.post(
          "/api/uploads/product-image",
          imageData,
          { headers: { "Content-Type": "multipart/form-data" } }
        );

        uploadedImageUrl = uploadResponse.data.image.url;
      }

      const payload = {
        ...form,
        price: Number(form.price),
        ...(uploadedImageUrl ? { imageUrl: uploadedImageUrl } : {}),
      };

      if (editingId) {
        await API.patch(`/api/products/${editingId}`, payload);
        setMessage("Product updated successfully.");
      } else {
        await API.post("/api/products", payload);
        setMessage("Product created successfully.");
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);
      setSelectedImage(null);
      setImagePreview("");
      setCurrentImageUrl("");

      await loadData();
    } catch (err) {
      console.error("Product save error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to save product. Please try again."
      );
    } finally {
      setSaving(false);
      setImageUploading(false);
    }
  };

  const changeStatus = async (product, status) => {
    const action =
      status === "ARCHIVED"
        ? "archive"
        : status === "ACTIVE"
          ? "activate"
          : "move to draft";

    if (!window.confirm(`Are you sure you want to ${action} this product?`)) {
      return;
    }

    try {
      setError("");
      setMessage("");

      if (status === "ARCHIVED") {
        await API.patch(`/api/products/${product.id}/archive`);
      } else {
        await API.patch(`/api/products/${product.id}`, { status });
      }

      setMessage(`Product ${action}d successfully.`);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update product status."
      );
    }
  };

  // Load variants for the selected product
  const openVariantManagement = async (product) => {
    setSelectedProduct(product);
    setShowVariantPanel(true);
    setShowVariantForm(false);
    setEditingVariantId(null);
    setVariantForm(emptyVariantForm);

    await loadVariants(product.id);
  };

  const loadVariants = async (productId) => {
    try {
      setVariantLoading(true);
      setError("");

      const response = await API.get(
        `/api/products/${productId}/variants`
      );

      setVariants(response.data.variants || []);
    } catch (err) {
      console.error("Variant loading error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to retrieve product variants."
      );
    } finally {
      setVariantLoading(false);
    }
  };

  const openCreateVariantForm = () => {
    setVariantForm(emptyVariantForm);
    setEditingVariantId(null);
    setShowVariantForm(true);
    setError("");
  };

  const openEditVariantForm = (variant) => {
    setVariantForm({
      sku: variant.sku || "",
      size: variant.size || "",
      color: variant.color || "",
      priceOverride:
        variant.priceOverride == null
          ? ""
          : String(variant.priceOverride),
      costPrice:
        variant.costPrice == null
          ? ""
          : String(variant.costPrice),
      stockQuantity: String(variant.stockQuantity ?? 0),
    });

    setEditingVariantId(variant.id);
    setShowVariantForm(true);
    setError("");
  };

  const handleVariantChange = (event) => {
    const { name, value } = event.target;

    setVariantForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Save a new or existing variant
  const handleVariantSubmit = async (event) => {
    event.preventDefault();

    if (!selectedProduct) return;

    setVariantSaving(true);
    setError("");
    setMessage("");

    try {
      if (editingVariantId) {
        const payload = {
          sku: variantForm.sku,
          size: variantForm.size,
          color: variantForm.color,
          priceOverride:
            variantForm.priceOverride === ""
              ? null
              : Number(variantForm.priceOverride),
          costPrice:
            variantForm.costPrice === ""
              ? null
              : Number(variantForm.costPrice),
        };

        await API.patch(
          `/api/products/variants/${editingVariantId}`,
          payload
        );

        setMessage("Variant updated successfully.");
      } else {
        const quantity = Number(variantForm.stockQuantity);

        if (!Number.isInteger(quantity) || quantity < 0) {
          setError("Stock quantity must be a non-negative whole number.");
          return;
        }

        if (variantForm.costPrice === "") {
          setError("Please enter the acquisition cost per unit.");
          return;
        }

        const payload = {
          sku: variantForm.sku,
          size: variantForm.size,
          color: variantForm.color,
          priceOverride:
            variantForm.priceOverride === ""
              ? null
              : Number(variantForm.priceOverride),
          costPrice: Number(variantForm.costPrice),
          stockQuantity: quantity,
        };

        await API.post(
          `/api/products/${selectedProduct.id}/variants`,
          payload
        );

        setMessage("Variant created successfully.");
      }

      setShowVariantForm(false);
      setVariantForm(emptyVariantForm);
      setEditingVariantId(null);

      await loadVariants(selectedProduct.id);
      await loadData();
    } catch (err) {
      console.error("Variant save error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to save variant. Please try again."
      );
    } finally {
      setVariantSaving(false);
    }
  };

  const formatMoney = (value) =>
    `KES ${Number(value || 0).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="admin-layout">
      <AdminSidebar />

      <main className="admin-main">
        <AdminHeader />

        <section className="admin-dashboard-content">
          <div className="products-page-heading">
            <div>
              <h1>Products Management</h1>
              <p>
                Manage your store catalogue, product information and variants.
              </p>
            </div>

            <button
              className="product-primary-button"
              onClick={openCreateForm}
            >
              + Add Product
            </button>
          </div>

          {message && (
            <div className="product-success">{message}</div>
          )}

          {error && (
            <div className="dashboard-error">{error}</div>
          )}

          <div className="products-filters">
            <input
              type="search"
              placeholder="Search products..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>

          <div className="products-table-container">
            {loading ? (
              <p className="dashboard-message">Loading products...</p>
            ) : products.length === 0 ? (
              <div className="products-empty">
                <h3>No products found</h3>
                <p>Try changing your filters or add a new product.</p>
              </div>
            ) : (
              <table className="products-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Condition</th>
                    <th>Variants</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {products.map((product) => {
                    const stock = (product.variants || []).reduce(
                      (total, variant) =>
                        total + Number(variant.stockQuantity || 0),
                      0
                    );

                    return (
                      <tr key={product.id}>
                        <td>
                          {product.images?.[0]?.imageUrl && (
                            <img
                              src={product.images[0].imageUrl}
                              alt={product.name}
                              className="admin-product-thumbnail"
                            />
                          )}
                          <strong>{product.name}</strong>
                          {product.isFeatured && (
                            <span className="featured-label">
                              Featured
                            </span>
                          )}
                        </td>

                        <td>{product.category?.name || "Uncategorised"}</td>

                        <td>{formatMoney(product.price)}</td>

                        <td>{product.condition}</td>

                        <td>{product.variants?.length || 0}</td>

                        <td>{stock}</td>

                        <td>
                          <span
                            className={`product-status ${product.status?.toLowerCase()}`}
                          >
                            {product.status}
                          </span>
                        </td>

                        <td>
                          <div className="product-actions">
                            <button
                              onClick={() => openEditForm(product)}
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => openVariantManagement(product)}
                            >
                              Variants
                            </button>

                            {product.status === "ACTIVE" && (
                              <button
                                onClick={() =>
                                  changeStatus(product, "DRAFT")
                                }
                              >
                                Draft
                              </button>
                            )}

                            {product.status === "DRAFT" && (
                              <button
                                onClick={() =>
                                  changeStatus(product, "ACTIVE")
                                }
                              >
                                Activate
                              </button>
                            )}

                            {product.status !== "ARCHIVED" && (
                              <button
                                className="archive-button"
                                onClick={() =>
                                  changeStatus(product, "ARCHIVED")
                                }
                              >
                                Archive
                              </button>
                            )}

                            {product.status === "ARCHIVED" && (
                              <button
                                onClick={() =>
                                  changeStatus(product, "ACTIVE")
                                }
                              >
                                Restore
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* PRODUCT FORM */}
          {showForm && (
            <div className="product-modal-backdrop">
              <form
                className="product-modal"
                onSubmit={handleSubmit}
              >
                <div className="product-modal-heading">
                  <div>
                    <h2>
                      {editingId ? "Edit Product" : "Add New Product"}
                    </h2>
                    <p>Enter the product information below.</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                  >
                    ✕
                  </button>
                </div>

                <label>Product Name</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Vintage Denim Jacket"
                  required
                />

                <label>Description</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Describe the product..."
                  rows={4}
                  required
                />

                <div className="product-image-field">
                  <label htmlFor="product-image-upload">Product Image</label>
                  <input
                    id="product-image-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                  />
                  <p className="product-image-help">
                    JPG, PNG or WEBP. Maximum file size: 5 MB.
                  </p>
                  {(imagePreview || currentImageUrl) && (
                    <div className="product-image-preview-wrap">
                      <img
                        src={imagePreview || currentImageUrl}
                        alt="Product preview"
                        className="product-image-preview"
                      />
                      {selectedImage && (
                        <button
                          type="button"
                          className="product-image-remove"
                          onClick={() => {
                            setSelectedImage(null);
                            setImagePreview("");
                            const input = document.getElementById("product-image-upload");
                            if (input) input.value = "";
                          }}
                        >
                          Cancel selected image
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="product-form-grid">
                  <div>
                    <label>Selling Price (KES)</label>
                    <input
                      type="number"
                      name="price"
                      value={form.price}
                      onChange={handleChange}
                      min="0.01"
                      step="0.01"
                      required
                    />
                  </div>

                  <div>
                    <label>Category</label>
                    <select
                      name="categoryId"
                      value={form.categoryId}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select category</option>
                      {categories
                        .filter((category) => category.isActive)
                        .map((category) => (
                          <option
                            key={category.id}
                            value={category.id}
                          >
                            {category.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <label>Product Condition</label>
                <select
                  name="condition"
                  value={form.condition}
                  onChange={handleChange}
                >
                  <option value="NEW">New</option>
                  <option value="GOOD">Good</option>
                  <option value="FAIR">Fair</option>
                </select>

                <label className="product-featured-option">
                  <input
                    type="checkbox"
                    name="isFeatured"
                    checked={form.isFeatured}
                    onChange={handleChange}
                  />
                  Feature this product
                </label>

                <div className="product-modal-actions">
                  <button
                    type="button"
                    className="product-cancel-button"
                    onClick={() => setShowForm(false)}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="product-primary-button"
                    disabled={saving || imageUploading}
                  >
                    {imageUploading
                      ? "Uploading image..."
                      : saving
                      ? "Saving..."
                      : editingId
                        ? "Save Changes"
                        : "Create Product"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* VARIANT MANAGEMENT PANEL */}
          {showVariantPanel && selectedProduct && (
            <div className="product-modal-backdrop">
              <div className="product-modal variant-management-modal">
                <div className="product-modal-heading">
                  <div>
                    <h2>Manage Product Variants</h2>
                    <p>{selectedProduct.name}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowVariantPanel(false);
                      setShowVariantForm(false);
                    }}
                  >
                    ✕
                  </button>
                </div>

                <button
                  className="product-primary-button"
                  onClick={openCreateVariantForm}
                  type="button"
                >
                  + Add Variant
                </button>

                {variantLoading ? (
                  <p className="dashboard-message">
                    Loading variants...
                  </p>
                ) : variants.length === 0 ? (
                  <div className="products-empty">
                    <h3>No variants yet</h3>
                    <p>
                      Add a size, colour or SKU to start managing this
                      product's inventory.
                    </p>
                  </div>
                ) : (
                  <div className="products-table-container">
                    <table className="products-table">
                      <thead>
                        <tr>
                          <th>SKU</th>
                          <th>Size</th>
                          <th>Colour</th>
                          <th>Selling Price</th>
                          <th>Cost Price</th>
                          <th>Stock</th>
                          <th>Actions</th>
                        </tr>
                      </thead>

                      <tbody>
                        {variants.map((variant) => (
                          <tr key={variant.id}>
                            <td>{variant.sku || "—"}</td>
                            <td>{variant.size || "—"}</td>
                            <td>{variant.color || "—"}</td>
                            <td>
                              {formatMoney(
                                variant.priceOverride ??
                                  selectedProduct.price
                              )}
                            </td>
                            <td>
                              {variant.costPrice == null
                                ? "Not recorded"
                                : formatMoney(variant.costPrice)}
                            </td>
                            <td>{variant.stockQuantity}</td>
                            <td>
                              <button
                                type="button"
                                onClick={() => openEditVariantForm(variant)}
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="variant-inventory-note">
                  Stock changes are managed separately in the Inventory
                  module to preserve inventory movement records.
                  <div>
                    <Link
                      to="/admin/inventory"
                      onClick={() => setShowVariantPanel(false)}
                    >
                      Open Inventory Management
                    </Link>
                  </div>
                </div>

                {/* ADD / EDIT VARIANT FORM */}
                {showVariantForm && (
                  <form
                    className="variant-form"
                    onSubmit={handleVariantSubmit}
                  >
                    <h3>
                      {editingVariantId
                        ? "Edit Variant"
                        : "Add New Variant"}
                    </h3>

                    <div className="product-form-grid">
                      <div>
                        <label>SKU</label>
                        <input
                          name="sku"
                          value={variantForm.sku}
                          onChange={handleVariantChange}
                          placeholder="e.g. EG-CL-001-M"
                        />
                      </div>

                      <div>
                        <label>Size</label>
                        <input
                          name="size"
                          value={variantForm.size}
                          onChange={handleVariantChange}
                          placeholder="e.g. Medium"
                        />
                      </div>

                      <div>
                        <label>Colour</label>
                        <input
                          name="color"
                          value={variantForm.color}
                          onChange={handleVariantChange}
                          placeholder="e.g. Blue"
                        />
                      </div>

                      <div>
                        <label>Selling Price (KES)</label>
                        <input
                          type="number"
                          name="priceOverride"
                          value={variantForm.priceOverride}
                          onChange={handleVariantChange}
                          min="0.01"
                          step="0.01"
                          placeholder={`Default: ${selectedProduct.price}`}
                        />
                      </div>

                      <div>
                        <label>Acquisition Cost (KES)</label>
                        <input
                          type="number"
                          name="costPrice"
                          value={variantForm.costPrice}
                          onChange={handleVariantChange}
                          min="0"
                          step="0.01"
                          required={!editingVariantId}
                        />
                      </div>

                      {!editingVariantId && (
                        <div>
                          <label>Initial Stock Quantity</label>
                          <input
                            type="number"
                            name="stockQuantity"
                            value={variantForm.stockQuantity}
                            onChange={handleVariantChange}
                            min="0"
                            step="1"
                            required
                          />
                        </div>
                      )}
                    </div>

                    <p className="variant-form-note">
                      {editingVariantId
                        ? "Editing variant details will not change existing stock."
                        : "Initial stock entered here will create an inventory RESTOCK movement."}
                    </p>

                    <div className="product-modal-actions">
                      <button
                        type="button"
                        className="product-cancel-button"
                        onClick={() => setShowVariantForm(false)}
                      >
                        Cancel
                      </button>

                      <button
                        type="submit"
                        className="product-primary-button"
                        disabled={variantSaving}
                      >
                        {variantSaving
                          ? "Saving..."
                          : editingVariantId
                            ? "Save Variant"
                            : "Create Variant"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default Products;
