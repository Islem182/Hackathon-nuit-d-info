export class ApiError extends Error {
  constructor(message, { status, cause, code } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.cause = cause;
  }
}

/** fetch wrapper with timeout, JSON parsing and readable errors. */
export async function fetchJson(url, { timeout = 12000, signal, ...init } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException('Timeout', 'TimeoutError')), timeout);
  const onAbort = () => ctrl.abort(signal.reason);
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
    if (!res.ok) {
      const reason = data?.reason || data?.message || res.statusText || 'Request failed';
      throw new ApiError(`${reason} (HTTP ${res.status})`, { status: res.status });
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError' && signal?.aborted) throw err;
    if (err?.name === 'TimeoutError' || ctrl.signal.reason?.name === 'TimeoutError')
      throw new ApiError('The data provider took too long to respond.', { code: 'timeout', cause: err });
    if (!navigator.onLine) throw new ApiError('You appear to be offline.', { code: 'offline', cause: err });
    throw new ApiError('Could not reach the data provider.', { code: 'network', cause: err });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
