import { useCallback, useEffect, useRef, useState } from 'react';

/** Run an async loader with abort, loading and error states. */
export function useAsync(loader, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ status: enabled ? 'loading' : 'idle', data: null, error: null });
  const [nonce, setNonce] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    if (!enabled) { setState({ status: 'idle', data: null, error: null }); return undefined; }
    const ctrl = new AbortController();
    setState((s) => ({ ...s, status: 'loading', error: null }));
    loaderRef.current(ctrl.signal)
      .then((data) => !ctrl.signal.aborted && setState({ status: 'success', data, error: null }))
      .catch((error) => !ctrl.signal.aborted && setState({ status: 'error', data: null, error }));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, nonce]);

  const retry = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, retry };
}
