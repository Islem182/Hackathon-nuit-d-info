import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getMe, signOut as apiSignOut, UNAUTHORIZED_EVENT } from './auth';
import { navigate } from '../utils/route';

/**
 * Who is signed in. status: 'loading' | 'authed' | 'anon' | 'error' (server unreachable).
 * Access to the app is only granted after the server confirms a session
 * (created when the AI human check succeeds).
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const me = await getMe();
      setUser(me);
      setStatus(me ? 'authed' : 'anon');
    } catch (err) {
      setError(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // a data request found the session expired: back to sign in
  useEffect(() => {
    const onUnauthorized = () => { setUser(null); setStatus('anon'); navigate('/signin', { replace: true }); };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  /** Called once the server has opened the session (verification passed). */
  const completeSignIn = useCallback((u) => {
    setUser(u);
    setStatus('authed');
    navigate('/', { replace: true });
    window.scrollTo(0, 0);
  }, []);

  const signOut = useCallback(async () => {
    try { await apiSignOut(); } catch { /* the cookie may already be gone */ }
    setUser(null);
    setStatus('anon');
    navigate('/signin', { replace: true });
  }, []);

  const value = useMemo(() => ({ user, status, error, refresh, completeSignIn, signOut }), [user, status, error, refresh, completeSignIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
