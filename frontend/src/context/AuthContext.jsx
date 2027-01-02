/**
 * Global login state shared by the whole React app (current user, login, logout, toast alerts).
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);       // Logged-in user summary (or null)
  const [loading, setLoading] = useState(true); // True while checking saved token on startup
  const [toasts, setToasts] = useState([]);     // Temporary popup messages at corner of screen

  // Show a short toast notification that auto-hides after 3.6 seconds
  const notify = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Re-fetch the current user's profile/badges from Django using the saved token
  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const me = await api.get('/api/auth/me/');
      setUser(me);
      return me;
    } catch {
      // Token expired or invalid — clear it and log out locally
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (identifier, password) => {
    const data = await api.post('/api/auth/login/', { identifier, password });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await api.post('/api/auth/register/', payload);
    setToken(data.token);
    setUser(data.user);
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout/');
    } catch {
      // Ignore if token already invalid
    }
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser, notify, toasts }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Hook used by any page/component to read `user`, `login`, `logout`, `notify`, etc. */
export function useAuth() {
  return useContext(AuthContext);
}
