import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { UNAUTHORIZED_EVENT, checkSession, postLogin, postLogout } from "../api";
import { clearToken, getToken, readToken, setToken } from "./token";

try {
  localStorage.removeItem("sdu.user");
} catch {
  /* storage unavailable */
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readToken(getToken()));
  const [checking, setChecking] = useState(() => !!readToken(getToken()));

  const dropSession = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    if (!readToken(getToken())) {
      clearToken();
      return;
    }
    let cancelled = false;
    checkSession()
      .then((valid) => !cancelled && !valid && dropSession())
      .catch(() => {
        /* backend unreachable: keep the user, the next real request will tell */
      })
      .finally(() => !cancelled && setChecking(false));
    return () => {
      cancelled = true;
    };
  }, [dropSession]);

  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, dropSession);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, dropSession);
  }, [dropSession]);

  const login = useCallback(async (role, loginId, password) => {
    let data;
    try {
      data = await postLogin(loginId, password, role);
    } catch (err) {
      return { ok: false, error: err.message };
    }

    if (data.result === 1) return { ok: false, error: "Wrong ID or password." };
    if (data.result === 2) {
      const other = role === "student" ? "staff" : "student";
      return { ok: false, error: `That isn't a ${role} account. Try the ${other} tab.` };
    }
    if (data.result !== 0) return { ok: false, error: "Login failed, try again." };
    if (!data.token) return { ok: false, error: "The server didn't start a session, try again." };

    setToken(data.token);
    setUser({ login: data.login, name: data.name, role: data.role || role });
    setChecking(false);
    return { ok: true };
  }, []);

  const logout = useCallback(async () => {
    try {
      await postLogout();
    } catch {
      /* backend unreachable, still log out here */
    }
    dropSession();
  }, [dropSession]);

  const value = useMemo(
    () => ({
      user,
      checking,
      isStaff: user?.role === "staff",
      isStudent: user?.role === "student",
      login,
      logout,
    }),
    [user, checking, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
