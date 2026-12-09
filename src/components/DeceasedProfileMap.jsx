import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '../styles/deceasedProfiles.css';

const defaultCenter = [16, 108];

export default function DeceasedProfileMap({ latitude, longitude, onChange, interactive = false, name }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const hasCoordinates = Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const map = L.map(containerRef.current, { scrollWheelZoom: false })
      .setView(defaultCenter, 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    mapRef.current = map;

    if (interactive) {
      map.on('click', event => {
        onChangeRef.current?.({
          latitude: Number(event.latlng.lat.toFixed(7)),
          longitude: Number(event.latlng.lng.toFixed(7)),
        });
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!hasCoordinates) {
      markerRef.current?.remove();
      markerRef.current = null;
      map.setView(defaultCenter, 5);
      return;
    }

    const position = [Number(latitude), Number(longitude)];
    if (!markerRef.current) {
      markerRef.current = L.marker(position, {
        icon: L.divIcon({
          className: 'deceased-map-marker',
          html: '<span></span>',
          iconSize: [26, 34],
          iconAnchor: [13, 32],
        }),
      }).addTo(map);
    } else {
      markerRef.current.setLatLng(position);
    }
    if (name) {
      const popup = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = name;
      const coordinates = document.createElement('div');
      coordinates.textContent = `${Number(latitude).toFixed(7)}, ${Number(longitude).toFixed(7)}`;
      popup.append(title, coordinates);
      markerRef.current.bindPopup(popup);
    }
    map.setView(position, 16);
  }, [hasCoordinates, latitude, longitude, name]);

  return <div ref={containerRef} className="deceased-map" aria-label="Bản đồ vị trí mộ phần" />;
}
