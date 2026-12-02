
import { useAuth } from "../../context/AuthContext";

function AdminHeader() {
  const { user, logout } = useAuth();

  return (
    <header className="admin-header">
      <div>
        <h2>Store Overview</h2>
        <p>Manage your Easy Gikomba store</p>
      </div>

      <div className="admin-header-user">
        <div className="admin-user-avatar">
          {user?.fullName?.charAt(0)?.toUpperCase() || "A"}
        </div>

        <div className="admin-user-details">
          <strong>{user?.fullName || "Administrator"}</strong>
          <span>Administrator</span>
        </div>

        <button onClick={logout} className="admin-logout">
          Logout
        </button>
      </div>
    </header>
  );
}

export default AdminHeader;
