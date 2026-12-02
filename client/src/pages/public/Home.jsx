
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import API from "../../services/api";
import "./Home.css";

const categoryGroups = [
  {
    id: "clothing",
    title: "Clothing",
    icon: "👕",
    keywords: ["cloth", "clothing", "apparel", "shirt", "dress", "wear"],
    description: "Find everyday looks and unique fashion pieces.",
  },
  {
    id: "bags",
    title: "Bags",
    icon: "👜",
    keywords: ["bag", "bags", "handbag", "backpack", "purse"],
    description: "Explore bags for every occasion.",
  },
  {
    id: "footwear",
    title: "Footwear",
    icon: "👟",
    keywords: ["shoe", "shoes", "footwear", "sneaker", "boot", "sandal"],
    description: "Step out in style with great finds.",
  },
];

function formatPrice(price) {
  return `KES ${Number(price || 0).toLocaleString("en-KE")}`;
}

function Home() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadHomepageData() {
      try {
        setLoading(true);
        setError("");

        const [productResponse, categoryResponse] = await Promise.all([
          API.get("/api/products"),
          API.get("/api/categories"),
        ]);

        if (!active) return;

        setProducts(productResponse.data.products || []);
        setCategories(categoryResponse.data.categories || []);
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "We could not load the store products. Please try again."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadHomepageData();

    return () => {
      active = false;
    };
  }, []);

  const featuredProducts = useMemo(() => {
    const featured = products.filter((product) => product.isFeatured);
    const selected = featured.length > 0 ? featured : products;

    return [...selected]
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      )
      .slice(0, 8);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    if (!term) return featuredProducts;

    return featuredProducts.filter((product) => {
      const searchableText = [
        product.name,
        product.description,
        product.category?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(term);
    });
  }, [featuredProducts, searchTerm]);

  const displayedCategories = useMemo(() => {
    return categoryGroups.map((group) => {
      const matchingCategory = categories.find((category) => {
        const name = category.name.toLowerCase();

        return group.keywords.some((keyword) =>
          name.includes(keyword)
        );
      });

      return {
        ...group,
        categoryName: matchingCategory?.name || group.title,
      };
    });
  }, [categories]);

  return (
    <main className="home-page">

      {/* Hero section */}
      <section className="home-hero">
        <div className="home-hero-content">
          <span className="home-eyebrow">
            EASY GIKOMBA • STYLE FOR EVERY DAY
          </span>

          <h1>
            Great finds.
            <br />
            <span>Better prices.</span>
          </h1>

          <p>
            Discover quality second-hand fashion, unique pieces and everyday
            essentials at prices you will love.
          </p>

          <div className="home-hero-actions">
            <Link
              to="/shop"
              className="home-button home-button-primary"
            >
              Shop Collection <span>→</span>
            </Link>

            <a href="#home-categories" className="home-text-link">
              Explore categories
            </a>
          </div>

          <div className="home-hero-note">
            <span className="home-note-line" />
            <span>
              Good style should be accessible to everyone.
            </span>
          </div>
        </div>

        <div
          className="home-hero-art"
          aria-label="Easy Gikomba fashion collection"
        >
          <div className="home-art-circle">
            <span className="home-art-small">THE</span>

            <strong>
              GOOD
              <br />
              FINDS
              <br />
              EDIT
            </strong>

            <span className="home-art-bottom">
              EASY GIKOMBA
            </span>
          </div>

          <div className="home-art-tag">
            STYLE
            <br />
            REDEFINED
          </div>
        </div>
      </section>

      {/* Categories */}
      <section
        className="home-category-section"
        id="home-categories"
      >
        <div className="home-section-heading">
          <div>
            <span className="home-eyebrow">FIND YOUR STYLE</span>
            <h2>Shop by category</h2>
          </div>

          <Link to="/shop" className="home-view-link">
            View all products →
          </Link>
        </div>

        <div className="home-category-grid">
          {displayedCategories.map((category) => (
            <Link
              to="/shop"
              className={`home-category-card home-category-${category.id}`}
              id={`home-category-${category.id}`}
              key={category.id}
            >
              <span className="home-category-icon">
                {category.icon}
              </span>

              <div>
                <span className="home-category-kicker">
                  EXPLORE
                </span>

                <h3>{category.categoryName}</h3>

                <p>{category.description}</p>
              </div>

              <span className="home-category-arrow">↗</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured products */}
      <section
        className="home-featured-section"
        id="home-featured"
      >
        <div className="home-section-heading">
          <div>
            <span className="home-eyebrow">
              HANDPICKED FOR YOU
            </span>

            <h2>Featured finds</h2>

            <p className="home-section-description">
              Fresh finds and pieces worth adding to your collection.
            </p>
          </div>

          <Link to="/shop" className="home-view-link">
            Shop everything →
          </Link>
        </div>

        <div className="home-search">
          <span>⌕</span>

          <input
            type="search"
            placeholder="Search these featured products..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            aria-label="Search featured products"
          />

          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
            >
              Clear
            </button>
          )}
        </div>

        {loading ? (
          <div className="home-status">
            Loading products...
          </div>
        ) : error ? (
          <div className="home-status home-status-error">
            <p>{error}</p>

            <button
              type="button"
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="home-status">
            {searchTerm
              ? "No featured products match your search."
              : "There are no products to display yet. Please check back soon."}
          </div>
        ) : (
          <div className="home-product-grid">
            {filteredProducts.map((product) => {
              const image = product.images?.[0]?.imageUrl;

              const stock = (product.variants || []).reduce(
                (total, variant) =>
                  total + Number(variant.stockQuantity || 0),
                0
              );

              return (
                <article
                  className="home-product-card"
                  key={product.id}
                >
                  <Link
                    to={`/product/${product.slug}`}
                    className="home-product-image"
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
                      <div className="home-product-no-image">
                        EASY GIKOMBA
                      </div>
                    )}

                    {product.isFeatured && (
                      <span className="home-product-label">
                        Featured
                      </span>
                    )}

                    {stock <= 0 && (
                      <span className="home-product-sold-out">
                        Sold out
                      </span>
                    )}
                  </Link>

                  <div className="home-product-info">
                    <span className="home-product-category">
                      {product.category?.name || "Fashion"}
                    </span>

                    <Link
                      to={`/product/${product.slug}`}
                      className="home-product-name"
                    >
                      {product.name}
                    </Link>

                    <div className="home-product-bottom">
                      <strong>
                        {formatPrice(product.price)}
                      </strong>

                      <span>
                        {stock > 0 ? "In stock" : "Unavailable"}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Why shop with us */}
      <section className="home-promise-section">
        <div className="home-promise-intro">
          <span className="home-eyebrow">
            THE EASY GIKOMBA DIFFERENCE
          </span>

          <h2>Style that makes sense.</h2>

          <p>
            We believe looking good should not mean spending more.
            Discover carefully selected fashion finds at accessible prices.
          </p>
        </div>

        <div className="home-promise-item">
          <span>01</span>
          <h3>Great value</h3>
          <p>
            Discover affordable pieces without compromising on style.
          </p>
        </div>

        <div className="home-promise-item">
          <span>02</span>
          <h3>Unique finds</h3>
          <p>
            Explore individual pieces and give your wardrobe its own character.
          </p>
        </div>

        <div className="home-promise-item">
          <span>03</span>
          <h3>Easy shopping</h3>
          <p>
            Browse our collection and shop conveniently from wherever you are.
          </p>
        </div>
      </section>

      {/* About us */}
      <section className="home-about-section">
        <div className="home-about-mark">
          EG.
        </div>

        <div className="home-about-content">
          <span className="home-eyebrow">
            A LITTLE ABOUT US
          </span>

          <h2>Welcome to Easy Gikomba.</h2>

          <p>
            Easy Gikomba brings fashion finds closer to you. Our goal
            is to make discovering and shopping for affordable
            second-hand fashion simple, convenient and enjoyable.
          </p>

          <p>
            From clothing to bags and footwear, we make it easier
            to find pieces that fit your style and your budget.
          </p>

          <Link
            to="/shop"
            className="home-button home-button-dark"
          >
            Discover the collection <span>→</span>
          </Link>
        </div>
      </section>

      {/* Contact */}
      <section className="home-contact-section">
        <div>
          <span className="home-eyebrow">
            LET'S CONNECT
          </span>

          <h2>Need help finding something?</h2>

          <p>
            Get in touch with us. We would be happy to hear from you.
          </p>
        </div>

        <div className="home-contact-actions">
          <a
            href="tel:0700785908"
            className="home-contact-phone"
          >
            <span>Call us</span>
            0700 785 908
          </a>

          <a
            href="https://www.instagram.com/stkng_?lqvp=MWNlaWJjcnJnNjEzag=="
            target="_blank"
            rel="noreferrer"
            className="home-instagram-link"
          >
            Follow us on Instagram ↗
          </a>
        </div>
      </section>

    </main>
  );
}

export default Home;
