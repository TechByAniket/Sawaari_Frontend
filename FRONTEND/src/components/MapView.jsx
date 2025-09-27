import React, { useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix default icon issue in Leaflet when using bundlers
import icon2x from 'leaflet/dist/images/marker-icon-2x.png';
import icon from 'leaflet/dist/images/marker-icon.png';
import shadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
  iconUrl: icon,
  iconRetinaUrl: icon2x,
  shadowUrl: shadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

const busEmojiIcon = L.divIcon({
  className: "custom-bus-icon",
  html: `
    <div style="
      background: red;
      border-radius: 50%;
      width: 30px;
      height: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 6px rgba(0,0,0,0.3);
    ">
      <span style="font-size: 22px; line-height: 22px;">🚌</span>
    </div>
  `,
  iconSize: [24,24],
  iconAnchor: [12, 12]
});

const MapView = ({ buses = [], selectedRoute, routeStops = [] }) => {
  const center = useMemo(() => {
    if (routeStops.length) return [routeStops[0].lat, routeStops[0].lng];
    if (buses.length) return [buses[0].location.lat, buses[0].location.lng];
    return [19.2183, 72.9781];
  }, [buses, routeStops]);

  // Only render map on client to avoid SSR/DOM timing issues
  const isClient = typeof window !== 'undefined' && typeof document !== 'undefined';

  return (
    <div className="h-[420px] w-full">
      {!isClient ? (
        <div className="h-full w-full flex items-center justify-center text-gray-500 text-sm">Loading map...</div>
      ) : (
        <MapContainer center={center} zoom={13} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {/* Draw selected route polyline */}
          {routeStops && routeStops.length > 1 && (
            <Polyline
              positions={routeStops.map(s => [s.lat, s.lng])}
              pathOptions={{ color: '#2563eb', weight: 4, opacity: 0.8 }}
            />
          )}

          {/* Draw stop dots */}
          {routeStops && routeStops.length > 0 && routeStops.map((s, idx) => (
            <CircleMarker
              key={`stop-${idx}`}
              center={[s.lat, s.lng]}
              radius={4}
              pathOptions={{ color: '#111827', weight: 1, fillColor: '#ffffff', fillOpacity: 1 }}
            >
              <Popup>
                <div className="text-sm font-medium">{s.stop_name}</div>
              </Popup>
            </CircleMarker>
          ))}

          {/* Active buses as emoji markers */}
          {buses.map(bus => (
            <Marker key={bus.id} position={[bus.location.lat, bus.location.lng]} icon={busEmojiIcon}>
              <Popup>
                <div className="space-y-1">
                  <div className="font-semibold">Route: {bus.route}</div>
                  {bus.direction && (<div className="text-sm">Direction: {bus.direction}</div>)}
                  <div className="text-sm">Status: {bus.status}</div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      )}
    </div>
  );
};

export default MapView;
