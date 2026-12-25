import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { authService } from "../services/authService.js";
import { persistSession, readSession, setUnauthorizedHandler } from "../services/api.js";
import AuthContext from "./authContext.js";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const [loading, setLoading] = useState(Boolean(readSession()?.token));

  const clearSession = useCallback((expired = false) => {
    persistSession(null);
    setSession(null);
    if (expired) toast.error("Your session expired. Please sign in again.");
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => clearSession(true));
    return () => setUnauthorizedHandler(undefined);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    const stored = readSession();
    if (!stored?.token) {
      return () => { active = false; };
    }

    authService.me()
      .then((user) => {
        if (active) {
          const restored = { token: stored.token, user };
          setSession(restored);
          persistSession(restored);
        }
      })
      .catch(() => {
        if (active) {
          persistSession(null);
          setSession(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const login = useCallback(async (credentials) => {
    const result = await authService.login(credentials);
    const nextSession = { token: result.token, user: result.user };
    persistSession(nextSession);
    setSession(nextSession);
    return result.user;
  }, []);

  const register = useCallback((payload) => authService.register(payload), []);
  const logout = useCallback(() => clearSession(false), [clearSession]);
  const value = useMemo(() => ({
    user: session?.user ?? null,
    token: session?.token ?? null,
    loading,
    login,
    register,
    logout,
  }), [session, loading, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
