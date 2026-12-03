import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { useEffect } from 'react';

export const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Palette-coloured HTML markers (no image assets needed). */
export function spotIcon({ active = false, level = 0, count = 0 }) {
  return L.divIcon({
    className: '',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    html: `<div class="map-pin ${active ? 'is-active' : ''} lvl-${level}">
      <span class="map-pin__ring"></span><span class="map-pin__core">${count > 0 ? count : ''}</span></div>`,
  });
}

export const reportIcon = L.divIcon({ className: '', iconSize: [14, 14], iconAnchor: [7, 7], html: '<div class="map-report"></div>' });
export const pickIcon = L.divIcon({ className: '', iconSize: [28, 28], iconAnchor: [14, 28], html: '<div class="map-pick"><svg width="28" height="28" viewBox="0 0 24 24" fill="#7BBDE8" stroke="#001D39" stroke-width="1.5"><path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5" fill="#001D39"/></svg></div>' });

export function FlyTo({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo(center, zoom ?? map.getZoom(), { duration: 1.2 });
  }, [center?.[0], center?.[1], zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function ClickHandler({ onClick }) {
  useMapEvents({ click: (e) => onClick?.(e.latlng) });
  return null;
}

/** Leaflet needs a size recalculation when revealed by animation. */
function InvalidateOnResize() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

export default function MapBase({ center, zoom = 5, children, className = '', ...rest }) {
  return (
    <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} className={`map ${className}`} {...rest}>
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
      <InvalidateOnResize />
      {children}
    </MapContainer>
  );
}
