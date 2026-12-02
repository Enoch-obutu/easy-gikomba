
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
} from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";

import Login from "./pages/public/Login";
import Register from "./pages/public/Register";
import Shop from "./pages/public/Shop";
import Home from "./pages/public/Home";
import ProductDetails from "./pages/public/ProductDetails";
import Cart from "./pages/public/Cart";
import Checkout from "./pages/public/Checkout";
import OrderConfirmation from "./pages/public/OrderConfirmation";
import CustomerAccount from "./pages/public/CustomerAccount";

import AdminDashboard from "./pages/admin/AdminDashboard";
import Products from "./pages/admin/Products";
import Inventory from "./pages/admin/Inventory";
import StockReceipts from "./pages/admin/StockReceipts";
import Orders from "./pages/admin/Orders";
import POS from "./pages/admin/POS";
import Expenses from "./pages/admin/Expenses";
import Reports from "./pages/admin/Reports";
import Customers from "./pages/admin/Customers";
import Messages from "./pages/admin/Messages";
import Settings from "./pages/admin/Settings";

import "./App.css";

function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        EASY GIKOMBA
      </Link>

      <nav>
        <Link to="/">Home</Link>
        <Link to="/shop">Shop</Link>
        <Link to="/shop">⌕ Search</Link>
        <Link to="/cart">Cart</Link>

        {user ? (
          <>
            {user.role === "ADMIN" ? (
              <Link to="/admin">Admin Dashboard</Link>
            ) : (
              <Link to="/account">My Account</Link>
            )}

            <button type="button" onClick={logout}>
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Sign Up</Link>
          </>
        )}
      </nav>
    </header>
  );
}

function Page({ title, description }) {
  return (
    <main className="page-container">
      <h1>{title}</h1>
      <p>{description}</p>
    </main>
  );
}

function ProtectedRoute({ adminOnly = false, children }) {
  const { token, user } = useAuth();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && user.role !== "ADMIN") {
    return <Navigate to="/" replace />;
  }

  if (!adminOnly && user.role === "ADMIN") {
    return <Navigate to="/admin" replace />;
  }

  return children || (
    <Page
      title="My Account"
      description="Your customer account dashboard."
    />
  );
}

function AppContent() {
  const { user } = useAuth();

  return (
    <>
      <Navbar />

      <Routes>
        {/* Homepage */}
        <Route path="/" element={<Home />} />

        {/* Public shopping routes */}
        <Route path="/shop" element={<Shop />} />
        <Route path="/product/:slug" element={<ProductDetails />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />

        <Route
          path="/order-confirmation/:orderId"
          element={<OrderConfirmation />}
        />

        {/* Authentication routes */}
        <Route
          path="/login"
          element={
            user ? (
              <Navigate
                to={user.role === "ADMIN" ? "/admin" : "/account"}
                replace
              />
            ) : (
              <Login />
            )
          }
        />

        <Route
          path="/register"
          element={
            user ? (
              <Navigate
                to={user.role === "ADMIN" ? "/admin" : "/account"}
                replace
              />
            ) : (
              <Register />
            )
          }
        />

        {/* Customer account routes */}
        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <CustomerAccount />
            </ProtectedRoute>
          }
        />

        <Route
          path="/account/orders/:orderId"
          element={
            <ProtectedRoute>
              <CustomerAccount />
            </ProtectedRoute>
          }
        />

        {/* Admin routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/products"
          element={
            <ProtectedRoute adminOnly>
              <Products />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/inventory"
          element={
            <ProtectedRoute adminOnly>
              <Inventory />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/stock-receipts"
          element={
            <ProtectedRoute adminOnly>
              <StockReceipts />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/orders"
          element={
            <ProtectedRoute adminOnly>
              <Orders />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/pos"
          element={
            <ProtectedRoute adminOnly>
              <POS />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/expenses"
          element={
            <ProtectedRoute adminOnly>
              <Expenses />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports"
          element={
            <ProtectedRoute adminOnly>
              <Reports />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/customers"
          element={
            <ProtectedRoute adminOnly>
              <Customers />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/messages"
          element={
            <ProtectedRoute adminOnly>
              <Messages />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/settings"
          element={
            <ProtectedRoute adminOnly>
              <Settings />
            </ProtectedRoute>
          }
        />

        {/* 404 route */}
        <Route
          path="*"
          element={
            <Page
              title="404 - Page Not Found"
              description="The requested page does not exist."
            />
          }
        />
      </Routes>

      <footer className="footer">
        © {new Date().getFullYear()} Easy Gikomba. All rights reserved.
      </footer>
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
