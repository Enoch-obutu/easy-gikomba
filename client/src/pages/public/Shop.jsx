
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import API from "../../services/api";
import "./Shop.css";

function formatPrice(price) {
  return `KES ${Number(price).toLocaleString("en-KE")}`;
}

function Shop() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sort, setSort] = useState("newest");

  useEffect(() => {
    async function loadShop() {
      try {
        setLoading(true);
        setError("");

        const [productResponse, categoryResponse] =
          await Promise.all([
            API.get("/api/products"),
            API.get("/api/categories"),
          ]);

        setProducts(productResponse.data.products || []);
        setCategories(categoryResponse.data.categories || []);
      } catch (err) {
        console.error("Shop loading error:", err);
        setError(
          err.response?.data?.message ||
          "Unable to load products. Please try again."
        );
      } finally {
        setLoading(false);
      }
    }

    loadShop();
  }, []);

  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (selectedCategory !== "all") {
      result = result.filter(
        (product) => product.categoryId === selectedCategory
      );
    }

    if (search.trim()) {
      const term = search.toLowerCase();

      result = result.filter((product) =>
        [
          product.name,
          product.description,
          product.category?.name,
        ]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(term))
      );
    }

    if (sort === "price-low") {
      result.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sort === "price-high") {
      result.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sort === "name") {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === "newest") {
      result.sort(
        (a, b) =>
          new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      );
    }

    return result;
  }, [products, selectedCategory, search, sort]);

  function getStock(product) {
    return (product.variants || []).reduce(
      (total, variant) => total + Number(variant.stockQuantity || 0),
      0
    );
  }

  if (loading) {
    return (
      <main className="shop-container">
        <div className="shop-message">Loading products...</div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="shop-container">
        <div className="shop-error">
          <h2>Something went wrong</h2>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="shop-container">
      <section className="shop-heading">
        <div>
          <span className="shop-eyebrow">EASY GIKOMBA COLLECTION</span>
          <h1>Shop All Products</h1>
          <p>
            Discover quality fashion finds at affordable prices.
          </p>
        </div>

        <span className="product-count">
          {filteredProducts.length} products
        </span>
      </section>

      <section className="shop-toolbar">
        <input
          type="search"
          placeholder="Search products..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search products"
        />

        <select
          value={sort}
          onChange={(event) => setSort(event.target.value)}
          aria-label="Sort products"
        >
          <option value="newest">Newest first</option>
          <option value="price-low">Price: Low to High</option>
          <option value="price-high">Price: High to Low</option>
          <option value="name">Name: A to Z</option>
        </select>
      </section>

      <section className="shop-layout">
        <aside className="shop-sidebar">
          <h3>Categories</h3>

          <button
            className={selectedCategory === "all" ? "active" : ""}
            onClick={() => setSelectedCategory("all")}
          >
            All Products
          </button>

          {categories.map((category) => (
            <button
              key={category.id}
              className={
                selectedCategory === category.id ? "active" : ""
              }
              onClick={() => setSelectedCategory(category.id)}
            >
              {category.name}
            </button>
          ))}
        </aside>

        <div className="shop-results">
          {filteredProducts.length === 0 ? (
            <div className="shop-empty">
              <h2>No products found</h2>
              <p>Try another search or category.</p>
              <button
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("all");
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="product-grid">
              {filteredProducts.map((product) => {
                const image = product.images?.[0]?.imageUrl;
                const stock = getStock(product);

                return (
                  <article className="shop-product" key={product.id}>
                    <Link
                      to={`/product/${product.slug}`}
                      className="shop-product-image"
                    >
                      {image ? (
                        <img
                          src={image}
                          alt={
                            product.images?.[0]?.altText ||
                            product.name
                          }
                          loading="lazy"
                        />
                      ) : (
                        <div className="shop-no-image">
                          EASY GIKOMBA
                        </div>
                      )}

                      {product.isFeatured && (
                        <span className="featured-label">
                          Featured
                        </span>
                      )}

                      {stock === 0 && (
                        <span className="sold-out-label">
                          Sold out
                        </span>
                      )}
                    </Link>

                    <div className="shop-product-info">
                      <span className="product-category">
                        {product.category?.name || "Fashion"}
                      </span>

                      <Link
                        to={`/product/${product.slug}`}
                        className="shop-product-name"
                      >
                        {product.name}
                      </Link>

                      <div className="shop-product-bottom">
                        <strong>{formatPrice(product.price)}</strong>
                        <span>
                          {stock > 0 ? "In stock" : "Unavailable"}
                        </span>
                      </div>

                      <span className="product-condition">
                        Condition: {product.condition || "GOOD"}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default Shop;
