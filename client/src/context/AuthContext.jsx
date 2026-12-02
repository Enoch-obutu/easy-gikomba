
import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(
    () => localStorage.getItem("easyGikombaToken")
  );

  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("easyGikombaUser");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      localStorage.removeItem("easyGikombaUser");
      localStorage.removeItem("easyGikombaToken");
      return null;
    }
  });

  const login = (newToken, userData) => {
    localStorage.setItem("easyGikombaToken", newToken);
    localStorage.setItem("easyGikombaUser", JSON.stringify(userData));

    setToken(newToken);
    setUser(userData);
  };

  const updateUser = (updatedUser) => {
    setUser((currentUser) => {
      const mergedUser = { ...currentUser, ...updatedUser };
      localStorage.setItem(
        "easyGikombaUser",
        JSON.stringify(mergedUser)
      );
      return mergedUser;
    });
  };

  const logout = () => {
    localStorage.removeItem("easyGikombaToken");
    localStorage.removeItem("easyGikombaUser");

    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ token, user, login, updateUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
