import React, { useState, useEffect, useMemo } from 'react';
import Header from './components/Header';
import MapView from './components/MapView';
import SearchBar from './components/SearchBar';
import BusList from './components/BusList';
import FeatureHighlights from './components/FeatureHighlights';
import { Bus, MapPin, Clock, Smartphone, BarChart3, Shield } from 'lucide-react';
import LocationPrompt from './components/LocationPrompt';
import MobileNav from './components/MobileNav';
import DeviceMockup from './components/DeviceMockup';
import { API_BASE_URL } from './config';
import allRoutes from './data/allRoutes';

function App() {
  const [selectedRoute, setSelectedRoute] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [routeStops, setRouteStops] = useState([]);
  const [buses, setBuses] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [homeEtaInfo, setHomeEtaInfo] = useState({ nearest_stop: null, incoming_buses: [] });
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);

  // Load stored location or show prompt on first visit
  useEffect(() => {
    try {
      const stored = localStorage.getItem('userLocation');
      const denied = localStorage.getItem('locationDenied');
      if (stored) {
        setUserLocation(JSON.parse(stored));
      } else if (denied !== 'true') {
        setShowLocationPrompt(true);
      }
    } catch (_) {
      // ignore storage errors
    }
  }, []);

  // Also try to get live browser geolocation for home page map
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Poll live active buses for selected route and set route stops
  useEffect(() => {
    let intervalId;
    const load = async () => {
      if (!selectedRoute) {
        setBuses([]);
        setRouteStops([]);
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        setRouteStops(allRoutes[selectedRoute] || []);
        const res = await fetch(`${API_BASE_URL}/buses/routes/${encodeURIComponent(selectedRoute)}/active-buses`);
        if (!res.ok) throw new Error('Failed to fetch active buses');
        const data = await res.json();
        const mapped = (Array.isArray(data) ? data : []).map(b => ({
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
    if (selectedRoute) {
      intervalId = setInterval(load, 5000);
    }
    return () => intervalId && clearInterval(intervalId);
  }, [selectedRoute]);

  // When no route is selected, show incoming buses at nearest stop to the user's device location
  useEffect(() => {
    if (selectedRoute) return; // only for home page map with no selected route
    let intervalId;
    const fetchEta = async () => {
      if (!userLocation) return;
      try {
        setIsLoading(true);
        const url = `${API_BASE_URL}/eta/to-nearest-stop?lat=${encodeURIComponent(userLocation.lat)}&lng=${encodeURIComponent(userLocation.lng)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Failed to fetch ETA');
        const data = await res.json();
        const incoming = Array.isArray(data?.incoming_buses) ? data.incoming_buses : [];
        const mapped = incoming.map(b => ({
          id: b.bus_id,
          route: b.route_no,
          location: { lat: Number(b.current_lat), lng: Number(b.current_lng) },
          status: 'incoming',
          direction: b.direction,
        }));
        setRouteStops([]); // do not draw any route on home map
        setHomeEtaInfo({
          nearest_stop: data?.nearest_stop || null,
          incoming_buses: incoming,
        });
        setBuses(mapped);
      } catch (_) {
        setBuses([]);
        setHomeEtaInfo({ nearest_stop: null, incoming_buses: [] });
      } finally {
        setIsLoading(false);
      }
    };
    fetchEta();
    intervalId = setInterval(fetchEta, 10000);
    return () => intervalId && clearInterval(intervalId);
  }, [userLocation, selectedRoute]);

  const handleRouteSearch = (route) => {
    setSelectedRoute(route);
    // Could also filter based on route here if desired
  };

  // Use live buses as-is
  const displayedBuses = buses;

  const onAllowLocation = (coords) => {
    setUserLocation(coords);
    setShowLocationPrompt(false);
    try { localStorage.setItem('userLocation', JSON.stringify(coords)); } catch (_) {}
  };
  const onDenyLocation = () => {
    setShowLocationPrompt(false);
    try { localStorage.setItem('locationDenied', 'true'); } catch (_) {}
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 pb-16">
      <Header />

      <LocationPrompt open={showLocationPrompt} onAllow={onAllowLocation} onDeny={onDenyLocation} />
      
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 to-purple-600/10"></div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center mb-8">
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-4">
              Track Your Bus in
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600"> Real-Time</span>
            </h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Never miss your bus again with SAWARI's intelligent tracking system. 
              Get live updates, ETAs, and seamless journey planning.
            </p>
          </div>

          {/* Search Bar */}
          <div className="max-w-2xl mx-auto mb-12">
            <SearchBar onSearch={handleRouteSearch} />
          </div>

          {/* Feature Highlights */}
          <FeatureHighlights />

          {/* Browser + Phone Mockup Preview */}
          {/* <DeviceMockup /> */}
        </div>
      </section>

      {/* Main Content */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Map Section */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-semibold text-gray-900 flex items-center">
                    <MapPin className="w-6 h-6 text-blue-600 mr-2" />
                    Live Bus Locations
                  </h2>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                    <span className="text-sm text-gray-600">Live</span>
                  </div>
                </div>
              </div>
              <MapView buses={displayedBuses} selectedRoute={selectedRoute} userLocation={userLocation} routeStops={routeStops} />
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Bus List / Incoming buses at nearest stop */}
            <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                  <Clock className="w-5 h-5 text-blue-600 mr-2" />
                  Upcoming Buses
                </h2>
              </div>
              {selectedRoute ? (
                <BusList buses={displayedBuses} isLoading={isLoading} />
              ) : (
                <div className="p-6">
                  {homeEtaInfo.nearest_stop ? (
                    <div className="mb-3 text-sm text-gray-700">
                      <div><span className="font-medium">Nearest Stop:</span> {homeEtaInfo.nearest_stop.stop_name}</div>
                      {homeEtaInfo.nearest_stop.distance_km !== undefined && (
                        <div><span className="font-medium">Distance:</span> {Number(homeEtaInfo.nearest_stop.distance_km).toFixed(2)} km</div>
                      )}
                    </div>
                  ) : (
                    <div className="text-sm text-gray-500 mb-3">Nearest stop not available.</div>
                  )}

                  {homeEtaInfo.incoming_buses && homeEtaInfo.incoming_buses.length > 0 ? (
                    <ul className="divide-y divide-gray-200">
                      {homeEtaInfo.incoming_buses.map((b) => (
                        <li key={`${b.trip_id}-${b.bus_id}`} className="py-2 flex items-center justify-between">
                          <div className="text-sm text-gray-800">
                            <div><span className="font-medium">Route:</span> {b.route_no} ({b.direction})</div>
                            <div><span className="font-medium">Bus No:</span> {b.bus_number}</div>
                            <div><span className="font-medium">Bus ID:</span> {b.bus_id}</div>
                          </div>
                          <div className="text-sm font-semibold text-blue-600">{b.eta_text}</div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-sm text-gray-500">No incoming buses found at your nearest stop.</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        </section>

    <DeviceMockup/>

      {/* Stats Section */}
      <section className="bg-gray-50 py-16 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Trusted by Thousands Daily
            </h2>
            <p className="text-lg text-gray-600">
              Making public transportation smarter and more reliable
            </p>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600 mb-2">50K+</div>
              <div className="text-gray-600">Daily Users</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600 mb-2">200+</div>
              <div className="text-gray-600">Bus Routes</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600 mb-2">95%</div>
              <div className="text-gray-600">Accuracy Rate</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-orange-600 mb-2">24/7</div>
              <div className="text-gray-600">Live Support</div>
            </div>
          </div>
        </div>
      </section>
      <MobileNav />
    </div>
  );
}

export default App;
