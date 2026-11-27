import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/services';
import { TOKEN_KEY, AUTH_LOGOUT_EVENT } from '../api/axiosClient';

const AuthContext = createContext(null);

/** Where each role lands after login. */
export const getHomeForRole = (user) => (user?.role === 'admin' ? '/admin' : '/dashboard');

/**
 * Where to go right after login/register:
 * 1. back to the protected page that bounced the user to /login
 * 2. home, if a checkout is waiting to be resumed
 * 3. the role's dashboard
 */
export const getPostLoginPath = (user, location) => {
  const from = location?.state?.from;
  if (from?.pathname && !['/login', '/register'].includes(from.pathname)) {
    return `${from.pathname}${from.search || ''}${from.hash || ''}`;
  }
  if (sessionStorage.getItem('pk_pending_checkout')) return '/';
  return getHomeForRole(user);
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  // Restore session on first load.
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    authApi
      .getMe()
      .then(({ user: me }) => setUser(me))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false));
  }, []);

  // Axios interceptor fires this when a token is rejected.
  useEffect(() => {
    const onForcedLogout = () => setUser(null);
    window.addEventListener(AUTH_LOGOUT_EVENT, onForcedLogout);
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, onForcedLogout);
  }, []);

  const startSession = useCallback(({ user: u, token }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(u);
    return u;
  }, []);

  const login = useCallback(
    async (email, password) => startSession(await authApi.login(email, password)),
    [startSession]
  );

  const register = useCallback(async (payload) => startSession(await authApi.register(payload)), [startSession]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
    }),
    [user, loading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
