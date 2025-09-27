import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import MapView from '../components/MapView';
import allRoutes from '../data/allRoutes';
import { API_BASE_URL } from '../config';

export default function RouteMapPage() {
  const { route_no } = useParams();
  const [buses, setBuses] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [routeStops, setRouteStops] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [etaInfo, setEtaInfo] = useState({ nearest_stop: null, incoming_buses: [] });

  useEffect(() => {
    let intervalId;
    const load = async () => {
      if (!route_no) {
        setBuses([]);
        setRouteStops([]);
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        setRouteStops(allRoutes[route_no] || []);
        const res = await fetch(`${API_BASE_URL}/buses/routes/${encodeURIComponent(route_no)}/active-buses`);
        if (!res.ok) throw new Error('Failed to fetch active buses');
        const data = await res.json();
        const mapped = (Array.isArray(data) ? data : []).map((b) => ({
          id: b.bus_id,
          route: b.route_no,
          location: { lat: Number(b.lat), lng: Number(b.lng) },
          status: b.status,
          direction: b.direction,
        }));
        setBuses(mapped);
      } catch (e) {
        setBuses([]);
      } finally {
        setIsLoading(false);
      }
    };

    load();
    if (route_no) {
      intervalId = setInterval(load, 5000);
    }
    return () => intervalId && clearInterval(intervalId);
  }, [route_no]);

  // Use browser geolocation (continuous) and poll ETA regularly
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (_err) => {
        // silently ignore; user may deny permissions
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  useEffect(() => {
    let etaInterval;
    const fetchEta = async () => {
      if (!userLocation) return;
      try {
        const { lat, lng } = userLocation;
        const url = `${API_BASE_URL}/eta/to-nearest-stop?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Failed to fetch ETA');
        const data = await res.json();
        const filtered = (data?.incoming_buses || []).filter(b => String(b.route_no) === String(route_no));
        setEtaInfo({ nearest_stop: data?.nearest_stop || null, incoming_buses: filtered });
      } catch (_) {
        setEtaInfo({ nearest_stop: null, incoming_buses: [] });
      }
    };
    fetchEta();
    etaInterval = setInterval(fetchEta, 10000);
    return () => etaInterval && clearInterval(etaInterval);
  }, [userLocation, route_no]);

  const title = useMemo(() => `Route ${route_no} — Live Map`, [route_no]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{title}</h1>
          <Link to="/" className="text-blue-600 hover:underline">← Back</Link>
        </div>

        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
              <span className="text-sm text-gray-600">{isLoading ? 'Loading…' : 'Live'}</span>
            </div>
            <div className="text-sm text-gray-500">Polling every 5s</div>
          </div>
          <MapView buses={buses} selectedRoute={route_no} routeStops={routeStops} />
        </div>

        {/* ETA to nearest stop (filtered for current route) */}
        <div className="mt-6 bg-white rounded-2xl shadow p-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">ETA to Your Nearest Stop</h2>
          {etaInfo.nearest_stop ? (
            <div className="mb-3 text-sm text-gray-700">
              <div><span className="font-medium">Nearest Stop:</span> {etaInfo.nearest_stop.stop_name}</div>
              {etaInfo.nearest_stop.distance_km !== undefined && (
                <div><span className="font-medium">Distance:</span> {Number(etaInfo.nearest_stop.distance_km).toFixed(2)} km</div>
              )}
            </div>
          ) : (
            <div className="text-sm text-gray-500 mb-3">Nearest stop not available.</div>
          )}

          {etaInfo.incoming_buses && etaInfo.incoming_buses.length > 0 ? (
            <ul className="divide-y divide-gray-200">
              {etaInfo.incoming_buses.map((b) => (
                <li key={`${b.trip_id}-${b.bus_id}`} className="py-2 flex items-center justify-between">
                  <div className="text-sm text-gray-800">
                    <div><span className="font-medium">Bus No:</span> {b.bus_number}</div>
                    <div><span className="font-medium">Bus ID:</span> {b.bus_id}</div>
                  </div>
                  <div className="text-sm font-semibold text-blue-600">{b.eta_text}</div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-sm text-gray-500">No incoming buses for route {route_no} at your nearest stop.</div>
          )}
        </div>
      </div>
    </div>
  );
}
