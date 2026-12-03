const toRad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in kilometres. */
export function distanceKm(a, b) {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Closest spot to a coordinate, with distance. */
export function nearestSpot(point, spots) {
  let best = null;
  for (const s of spots) {
    const d = distanceKm(point, s);
    if (!best || d < best.distance) best = { spot: s, distance: d };
  }
  return best;
}

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const degToCompass = (deg) =>
  deg == null || Number.isNaN(deg) ? '—' : COMPASS[Math.round(((deg % 360) / 22.5)) % 16];

export const formatCoords = (lat, lng) => `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`;
