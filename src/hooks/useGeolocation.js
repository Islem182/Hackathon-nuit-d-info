import { useCallback, useState } from 'react';

export function useGeolocation() {
  const [state, setState] = useState({ status: 'idle', coords: null, error: null });
  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'error', coords: null, error: 'Geolocation is not supported by this browser.' });
      return;
    }
    setState((s) => ({ ...s, status: 'loading', error: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) => setState({ status: 'success', coords: { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }, error: null }),
      (err) => setState({ status: 'error', coords: null, error: err.code === 1 ? 'Location permission denied.' : 'Could not determine your location.' }),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  }, []);
  return { ...state, locate };
}
