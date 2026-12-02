
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Boxes,
  Truck,
  ShoppingBag,
  Store,
  Receipt,
  ChartNoAxesCombined,
  Users,
  MessageSquare,
  Settings,
  X,
  ChevronRight,
} from "lucide-react";

const menuItems = [
  {
    title: "Dashboard",
    path: "/admin",
    icon: LayoutDashboard,
    end: true,
  },
  {
    title: "Products",
    path: "/admin/products",
    icon: Package,
  },
  {
    title: "Inventory",
    path: "/admin/inventory",
    icon: Boxes,
  },
  {
    title: "Stock Receipts",
    path: "/admin/stock-receipts",
    icon: Truck,
  },
  {
    title: "Orders",
    path: "/admin/orders",
    icon: ShoppingBag,
  },
  {
    title: "Point of Sale",
    path: "/admin/pos",
    icon: Store,
  },
  {
    title: "Expenses",
    path: "/admin/expenses",
    icon: Receipt,
  },
  {
    title: "Reports",
    path: "/admin/reports",
    icon: ChartNoAxesCombined,
  },
  {
    title: "Customers",
    path: "/admin/customers",
    icon: Users,
  },
  {
    title: "Messages",
    path: "/admin/messages",
    icon: MessageSquare,
  },
  {
    title: "Settings",
    path: "/admin/settings",
    icon: Settings,
  },
];

function AdminSidebar({ isOpen = true, onClose = () => {} }) {
  return (
    <>
      {/* Mobile overlay */}
      <div
        className={`admin-sidebar-overlay ${
          isOpen ? "visible" : ""
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`admin-sidebar ${
          isOpen ? "open" : ""
        }`}
        aria-label="Admin navigation"
      >
        {/* Sidebar header */}
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-brand">
            <div className="admin-brand-mark">
              EG
            </div>

            <div className="admin-brand-text">
              <h2>Easy Gikomba</h2>
              <small>ADMINISTRATION</small>
            </div>
          </div>

          <button
            type="button"
            className="admin-sidebar-close"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation label */}
        <div className="admin-sidebar-label">
          MAIN MENU
        </div>

        {/* Navigation links */}
        <nav className="admin-sidebar-nav">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end || false}
                className={({ isActive }) =>
                  `admin-sidebar-link ${
                    isActive ? "active" : ""
                  }`
                }
                onClick={onClose}
              >
                <Icon
                  className="admin-sidebar-icon"
                  size={19}
                  strokeWidth={1.8}
                />

                <span>{item.title}</span>

                <ChevronRight
                  className="admin-sidebar-chevron"
                  size={15}
                />
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="admin-sidebar-footer">
          <span className="admin-footer-indicator" />

          <div className="admin-footer-text">
            <strong>Easy Gikomba</strong>
            <small>Admin workspace</small>
          </div>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
