
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import API from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import "./ProductDetails.css";

function formatPrice(price) {
  return `KES ${Number(price).toLocaleString("en-KE")}`;
}

function ProductDetails() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [product, setProduct] = useState(null);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);

  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadProduct() {
      try {
        setLoading(true);
        setError("");

        const response = await API.get("/api/products");
        const products = response.data.products || [];

        const foundProduct = products.find(
          (item) => item.slug === slug
        );

        if (!foundProduct) {
          setError("Product not found or no longer available.");
          return;
        }

        setProduct(foundProduct);

        const availableVariant = (foundProduct.variants || []).find(
          (variant) => Number(variant.stockQuantity) > 0
        );

        if (availableVariant) {
          setSelectedVariantId(availableVariant.id);
        }
      } catch (err) {
        console.error("Product loading error:", err);
        setError(
          err.response?.data?.message ||
          "Unable to load this product. Please try again."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProduct();
  }, [slug]);

  const variants = product?.variants || [];

  const selectedVariant = useMemo(
    () =>
      variants.find(
        (variant) => variant.id === selectedVariantId
      ),
    [variants, selectedVariantId]
  );

  const stock = Number(selectedVariant?.stockQuantity || 0);

  const price = selectedVariant?.priceOverride != null
    ? selectedVariant.priceOverride
    : product?.price;

  function variantLabel(variant) {
    const details = [
      variant.size,
      variant.color,
      variant.sku ? `SKU: ${variant.sku}` : null,
    ].filter(Boolean);

    return details.length ? details.join(" / ") : "Standard";
  }

  async function handleAddToCart() {
    setMessage("");
    setError("");

    if (!user) {
      navigate("/login", {
        state: { from: `/product/${slug}` },
      });
      return;
    }

    if (user.role !== "CUSTOMER") {
      setError("Only customer accounts can add products to a cart.");
      return;
    }

    if (!selectedVariant) {
      setError("Please select an available product option.");
      return;
    }

    if (stock < 1) {
      setError("This product option is out of stock.");
      return;
    }

    if (quantity < 1 || quantity > stock) {
      setError(`Please select a quantity between 1 and ${stock}.`);
      return;
    }

    try {
      setAdding(true);

      const response = await API.post("/api/cart", {
        variantId: selectedVariant.id,
        quantity,
      });

      setMessage(
        response.data.message || "Product added to your cart."
      );
    } catch (err) {
      console.error("Add to cart error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to add this product to your cart."
      );
    } finally {
      setAdding(false);
    }
  }

  if (loading) {
    return (
      <main className="product-details-container">
        <p>Loading product...</p>
      </main>
    );
  }

  if (error && !product) {
    return (
      <main className="product-details-container">
        <div className="product-details-message">
          <h2>Product unavailable</h2>
          <p>{error}</p>
          <Link to="/shop">Return to Shop</Link>
        </div>
      </main>
    );
  }

  if (!product) return null;

  const images = product.images || [];
  const activeImage = images[selectedImage]?.imageUrl;
  const hasAvailableVariant = variants.some(
    (variant) => Number(variant.stockQuantity) > 0
  );

  return (
    <main className="product-details-container">
      <div className="product-breadcrumb">
        <Link to="/">Home</Link>
        <span>/</span>
        <Link to="/shop">Shop</Link>
        <span>/</span>
        <span>{product.name}</span>
      </div>

      <section className="product-details-layout">
        <div className="product-gallery">
          <div className="product-main-image">
            {activeImage ? (
              <img src={activeImage} alt={product.name} />
            ) : (
              <div className="product-image-placeholder">
                EASY GIKOMBA
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="product-thumbnails">
              {images.map((image, index) => (
                <button
                  key={image.id || image.imageUrl}
                  type="button"
                  className={
                    selectedImage === index ? "selected" : ""
                  }
                  onClick={() => setSelectedImage(index)}
                  aria-label={`View product image ${index + 1}`}
                >
                  <img
                    src={image.imageUrl}
                    alt={image.altText || product.name}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-information">
          <span className="product-detail-category">
            {product.category?.name || "Fashion"}
          </span>

          <h1>{product.name}</h1>

          <div className="product-detail-price">
            {formatPrice(price ?? product.price)}
          </div>

          <p className="product-detail-condition">
            Condition: <strong>{product.condition || "GOOD"}</strong>
          </p>

          <div className="product-description">
            <h3>Product Description</h3>
            <p>
              {product.description || "No description available."}
            </p>
          </div>

          <div className="product-variant-section">
            <label htmlFor="product-variant">
              Select Size / Colour / Option
            </label>

            <select
              id="product-variant"
              value={selectedVariantId}
              onChange={(event) => {
                setSelectedVariantId(event.target.value);
                setQuantity(1);
                setMessage("");
                setError("");
              }}
            >
              <option value="">Choose an option</option>

              {variants.map((variant) => (
                <option
                  key={variant.id}
                  value={variant.id}
                  disabled={Number(variant.stockQuantity) < 1}
                >
                  {variantLabel(variant)}
                  {" — "}
                  {Number(variant.stockQuantity) > 0
                    ? `${variant.stockQuantity} available`
                    : "Out of stock"}
                </option>
              ))}
            </select>
          </div>

          {selectedVariant && (
            <div className="selected-variant-stock">
              {stock > 0
                ? `${stock} item(s) available`
                : "This option is out of stock"}
            </div>
          )}

          <div className="product-quantity-section">
            <label htmlFor="product-quantity">Quantity</label>

            <input
              id="product-quantity"
              type="number"
              min="1"
              max={stock || 1}
              value={quantity}
              disabled={!selectedVariant || stock < 1}
              onChange={(event) => {
                const value = Number(event.target.value);

                if (value >= 1 && value <= stock) {
                  setQuantity(value);
                }
              }}
            />
          </div>

          {error && (
            <div className="product-feedback error">
              {error}
            </div>
          )}

          {message && (
            <div className="product-feedback success">
              {message}
              {" "}
              <Link to="/cart">View Cart</Link>
            </div>
          )}

          <button
            className="add-to-cart-button"
            type="button"
            onClick={handleAddToCart}
            disabled={
              adding ||
              !hasAvailableVariant ||
              !selectedVariant ||
              stock < 1
            }
          >
            {adding
              ? "Adding to Cart..."
              : !hasAvailableVariant
                ? "Out of Stock"
                : "Add to Cart"}
          </button>

          <p className="product-shopping-note">
            Quality fashion finds at affordable prices.
          </p>
        </div>
      </section>
    </main>
  );
}

export default ProductDetails;
