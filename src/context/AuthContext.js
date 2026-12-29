import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch, setUnauthorizedHandler } from '../api';
import { getToken, getUser, saveAuth, clearAuth } from '../authStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const t = await getToken();
      const u = await getUser();
      setToken(t);
      setUser(u);
      setReady(true);
    })();
  }, []);

  // When the server says the token is no longer valid, clear the user here too.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = async (email, password) => {
    const data = await apiFetch('/api/auth/login', { method: 'POST', body: { email, password } });
    setToken(data.token);
    setUser(data.user);
    await saveAuth(data.token, data.user);
  };

  const register = async (email, password) => {
    await apiFetch('/api/auth/register', { method: 'POST', body: { email, password } });
    await login(email, password);
  };

  const logout = async () => {
    setToken(null);
    setUser(null);
    await clearAuth();
  };

  const value = useMemo(() => ({ token, user, ready, login, register, logout, isAdmin: user?.role === 'admin' }), [token, user, ready]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
