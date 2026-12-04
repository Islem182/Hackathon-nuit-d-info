/**
 * Client for the Ocean Watch accounts API (server/auth.js).
 * The session lives in an HttpOnly cookie set by the server: nothing secret is stored in JS.
 */
import { config } from '../config/env';

export class AuthError extends Error {
  constructor(message, { status, fields, data, code } = {}) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.fields = fields || null;
    this.data = data || null;
    this.code = code;
  }
}

/** Fired when the server says the session is gone (expired, signed out elsewhere). */
export const UNAUTHORIZED_EVENT = 'oceanwatch:unauthorized';
export const notifyUnauthorized = () => window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));

// The final answer can trigger up to three AI calls on the server, so allow time.
async function request(path, { method = 'GET', body, timeout = 45000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${config.auth.url}${path}`, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (err) {
    if (ctrl.signal.aborted) throw new AuthError('The server took too long to respond. Please try again.', { code: 'timeout' });
    throw new AuthError(
      navigator.onLine === false
        ? 'You appear to be offline.'
        : 'Cannot reach the Ocean Watch server. Make sure it is running (npm run dev starts it).',
      { code: 'network', data: err }
    );
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty or non-JSON */ }
  if (!res.ok) {
    throw new AuthError(data?.message || `Request failed (HTTP ${res.status})`, { status: res.status, fields: data?.fields, data });
  }
  return data;
}

export async function getMe() {
  try {
    return (await request('/auth/me', { timeout: 12000 })).user;
  } catch (err) {
    if (err.status === 401) return null;
    throw err;
  }
}

export const signUp = ({ name, email, password, language }) =>
  request('/auth/signup', { method: 'POST', body: { name, email, password, language } });

export const signIn = ({ email, password, language }) =>
  request('/auth/signin', { method: 'POST', body: { email, password, language } });

export const signOut = () => request('/auth/signout', { method: 'POST', body: {} });

export const getChallenge = (id) => request(`/auth/challenge/${encodeURIComponent(id)}`, { timeout: 12000 });

export const cancelChallenge = (id) =>
  request(`/auth/challenge/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: {}, timeout: 8000 });

/**
 * Sends one answer to Detective BYTE.
 * Resolves { session } while questioning, or { session, result } once the verdict is in.
 * A failed verification (HTTP 403) also resolves, with result.passed === false.
 */
export async function answerChallenge(id, answer) {
  try {
    return await request(`/auth/challenge/${encodeURIComponent(id)}/answer`, { method: 'POST', body: { answer } });
  } catch (err) {
    if (err.status === 403 && err.data?.result) return err.data;
    throw err;
  }
}
