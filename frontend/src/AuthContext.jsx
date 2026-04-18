import { createContext, useContext, useState, useCallback } from "react";
import { api, logout as apiLogout } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("ix_user")); }
    catch { return null; }
  });

  const login = useCallback(async ({ login, password, role }) => {
    const res = await api.login({ login, password, role });
    localStorage.setItem("ix_token", res.token);
    localStorage.setItem("ix_user",  JSON.stringify(res.user));
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    apiLogout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
