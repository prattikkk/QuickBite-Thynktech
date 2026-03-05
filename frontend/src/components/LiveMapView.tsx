/**
 * LiveMapView — Interactive Mapbox GL map with live driver tracking.
 *
 * Enhanced with:
 *  • Smooth driver marker animation (requestAnimationFrame lerp)
 *  • Driver heading rotation using bearingTo()
 *  • Recenter / follow-driver floating button
 *  • Dark mode map style toggle
 *  • Rider-nearby browser notification (500m threshold)
 *  • Multi-stop route: vendor → driver → delivery
 *  • Order status timeline overlay
 *  • Traffic layer toggle
 *  • Arrival detection with animation
 *  • Distance badge with live ETA
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import api from '../services/api';
import 'mapbox-gl/dist/mapbox-gl.css';
import { mapboxgl, MAP_STYLES, ARRIVAL_THRESHOLD_KM, NEARBY_THRESHOLD_KM } from '../utils/mapbox';
import { haversineKm, bearingTo, fetchRoute, formatDistance } from '../utils/geo';

interface ExtraMarker {
  lat: number;
  lng: number;
  label?: string;
  color?: string;
}

interface LiveMapViewProps {
  orderId: string;
  vendorLat?: number;
  vendorLng?: number;
  deliveryLat?: number;
  deliveryLng?: number;
  vendorName?: string;
  /** Pre-supplied driver location from parent (optional) */
  driverLat?: number;
  driverLng?: number;
  className?: string;
  /** When true, uses driverLat/driverLng props directly (driver's own GPS) instead of polling the API */
  isDriverView?: boolean;
  /** Additional markers to render (e.g. all assigned order destinations) */
  extraMarkers?: ExtraMarker[];
  /** When true, hides the vendor marker and excludes vendor from the route line */
  hideVendor?: boolean;
  /** Callback fired when road-based route info updates */
  onRouteUpdate?: (info: { distanceKm: number; durationMin: number; steps?: import('../utils/geo').RouteStep[] } | null) => void;
  /** Request turn-by-turn steps from Directions API (default false) */
  fetchSteps?: boolean;
  /** Show traffic layer toggle */
  showTrafficToggle?: boolean;
  /** Order status for timeline overlay */
  orderStatus?: string;
}

const USE_WEBSOCKET = import.meta.env.VITE_USE_WEBSOCKET === 'true';
const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:8080/ws';

// ── Smooth marker animation helper ─────────────────────────────────
function animateMarkerTo(
  marker: mapboxgl.Marker,
  targetLng: number,
  targetLat: number,
  duration = 1000,
) {
  const start = marker.getLngLat();
  const startTime = performance.now();

  function animate(now: number) {
    const elapsed = now - startTime;
    const t = Math.min(elapsed / duration, 1);
    // Ease-out cubic for smooth deceleration
    const ease = 1 - Math.pow(1 - t, 3);

    const lng = start.lng + (targetLng - start.lng) * ease;
    const lat = start.lat + (targetLat - start.lat) * ease;
    marker.setLngLat([lng, lat]);

    if (t < 1) {
      requestAnimationFrame(animate);
    }
  }

  requestAnimationFrame(animate);
}

// ── Persistent dark mode preference ────────────────────────────────
const DARK_MODE_KEY = 'quickbite_map_dark';
function getStoredDarkMode(): boolean {
  try {
    return localStorage.getItem(DARK_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function LiveMapView({
  orderId,
  vendorLat,
  vendorLng,
  deliveryLat,
  deliveryLng,
  vendorName,
  driverLat: initDriverLat,
  driverLng: initDriverLng,
  className = '',
  isDriverView = false,
  extraMarkers = [],
  hideVendor = false,
  onRouteUpdate,
  fetchSteps: _fetchSteps = false,
  showTrafficToggle = false,
  orderStatus,
}: LiveMapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const driverMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const driverElRef = useRef<HTMLDivElement | null>(null);
  const clientRef = useRef<Client | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [trafficVisible, setTrafficVisible] = useState(false);
  const [darkMode, setDarkMode] = useState(getStoredDarkMode);
  const [followDriver, setFollowDriver] = useState(true);
  const [userPanned, setUserPanned] = useState(false);
  const [nearbyNotified, setNearbyNotified] = useState(false);

  const [driverPos, setDriverPos] = useState<{ lat: number; lng: number } | null>(
    initDriverLat != null && initDriverLng != null
      ? { lat: initDriverLat, lng: initDriverLng }
      : null,
  );
  const prevDriverPosRef = useRef<{ lat: number; lng: number } | null>(null);
  const [driverHeading, setDriverHeading] = useState<number | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [routeInfo, setRouteInfo] = useState<{ distanceKm: number; durationMin: number } | null>(null);
  const routeFetchRef = useRef<AbortController | null>(null);
  const lastRouteFetchRef = useRef<number>(0);
  const [arrived, setArrived] = useState(false);

  // Stable callback for updating driver position
  const updateDriverPos = useCallback((lat: number, lng: number) => {
    setDriverPos((prev) => {
      // Calculate heading from previous to new position
      if (prev && (prev.lat !== lat || prev.lng !== lng)) {
        const heading = bearingTo(prev.lat, prev.lng, lat, lng);
        // Only update heading for meaningful movements (>5m)
        const dist = haversineKm(prev.lat, prev.lng, lat, lng);
        if (dist > 0.005) {
          setDriverHeading(heading);
        }
        prevDriverPosRef.current = prev;
      }
      return { lat, lng };
    });
  }, []);

  // Track whether we ever got a driver position
  const hasReceivedDriverPosRef = useRef(false);

  // ── Dark mode persistence ─────────────────────────────────────────
  useEffect(() => {
    try {
      localStorage.setItem(DARK_MODE_KEY, String(darkMode));
    } catch { /* ignore */ }
  }, [darkMode]);

  // ── Rider-nearby browser notification ─────────────────────────────
  useEffect(() => {
    if (isDriverView || nearbyNotified || !driverPos || deliveryLat == null || deliveryLng == null) return;

    const dist = haversineKm(driverPos.lat, driverPos.lng, deliveryLat, deliveryLng);
    if (dist < NEARBY_THRESHOLD_KM && !nearbyNotified) {
      setNearbyNotified(true);

      // Request browser notification
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('🛵 Driver is nearby!', {
          body: `Your driver is ${formatDistance(dist)} away. Get ready!`,
          icon: '/icons/icon-192x192.svg',
          tag: `nearby-${orderId}`,
        });
      } else if ('Notification' in window && Notification.permission !== 'denied') {
        Notification.requestPermission().then((perm) => {
          if (perm === 'granted') {
            new Notification('🛵 Driver is nearby!', {
              body: `Your driver is ${formatDistance(dist)} away. Get ready!`,
              icon: '/icons/icon-192x192.svg',
              tag: `nearby-${orderId}`,
            });
          }
        });
      }
    }
  }, [driverPos, deliveryLat, deliveryLng, isDriverView, nearbyNotified, orderId]);

  // ── Poll REST fallback ────────────────────────────────────────────
  const pollLocation = useCallback(async () => {
    try {
      const response = await api.get<any, any>(`/drivers/orders/${orderId}/location`);
      const data = response?.data ?? response;
      if (data && data.lat != null && data.lng != null) {
        hasReceivedDriverPosRef.current = true;
        updateDriverPos(Number(data.lat), Number(data.lng));
      }
    } catch {
      // silently ignore
    }
  }, [orderId, updateDriverPos]);

  // ── Sync driverLat/driverLng props directly in driver view mode ──
  useEffect(() => {
    if (isDriverView && initDriverLat != null && initDriverLng != null) {
      updateDriverPos(initDriverLat, initDriverLng);
    }
  }, [isDriverView, initDriverLat, initDriverLng, updateDriverPos]);

  // ── WebSocket / Polling setup (skip in driver view mode) ──────────
  useEffect(() => {
    if (!orderId || isDriverView) return;

    let fastPollCount = 0;
    const MAX_FAST_POLLS = 10;

    const smartPoll = () => {
      pollLocation();
      fastPollCount++;
      if (fastPollCount >= MAX_FAST_POLLS || hasReceivedDriverPosRef.current) {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = setInterval(pollLocation, 8_000);
      }
    };

    if (USE_WEBSOCKET) {
      try {
        const token = localStorage.getItem('quickbite_token');
        const client = new Client({
          webSocketFactory: () => new SockJS(WS_URL),
          connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
          reconnectDelay: 5000,
        });
        client.onConnect = () => {
          client.subscribe(`/topic/orders.${orderId}.location`, (msg) => {
            try {
              const payload = JSON.parse(msg.body);
              if (payload.lat != null && payload.lng != null) {
                hasReceivedDriverPosRef.current = true;
                updateDriverPos(payload.lat, payload.lng);
              }
            } catch { /* ignore */ }
          });
        };
        client.activate();
        clientRef.current = client;
      } catch { /* ignore */ }
    }

    pollLocation();
    pollRef.current = setInterval(smartPoll, 3_000);

    return () => {
      clientRef.current?.deactivate();
      clientRef.current = null;
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [orderId, pollLocation, updateDriverPos, isDriverView]);

  // ── Initialize Mapbox map ─────────────────────────────────────────
  useEffect(() => {
    if (!mapContainer.current) return;
    if (mapRef.current) return;

    const centerLat = deliveryLat ?? vendorLat ?? 0;
    const centerLng = deliveryLng ?? vendorLng ?? 0;

    if (centerLat === 0 && centerLng === 0) return;

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: darkMode ? MAP_STYLES.dark : MAP_STYLES.streets,
      center: [centerLng, centerLat],
      zoom: 14,
      attributionControl: false,
    });

    map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-left');
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');

    // Detect user panning to show recenter button
    map.on('dragstart', () => {
      setUserPanned(true);
      setFollowDriver(false);
    });

    map.on('load', () => {
      setMapReady(true);

      // ── Traffic layer (initially hidden) ─────────────────────────
      map.addSource('mapbox-traffic', {
        type: 'vector',
        url: 'mapbox://mapbox.mapbox-traffic-v1',
      });
      map.addLayer({
        id: 'traffic-layer',
        type: 'line',
        source: 'mapbox-traffic',
        'source-layer': 'traffic',
        layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'none' },
        paint: {
          'line-color': [
            'match', ['get', 'congestion'],
            'low', '#2dc937',
            'moderate', '#e7b416',
            'heavy', '#cc3232',
            'severe', '#990000',
            '#aaaaaa',
          ],
          'line-width': 2.5,
          'line-opacity': 0.7,
        },
      });

      // ── Add vendor marker ────────────────────────────────────────
      if (vendorLat != null && vendorLng != null && !hideVendor) {
        const vendorEl = document.createElement('div');
        vendorEl.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;
            background:#f97316;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3);
            cursor:pointer" title="${vendorName || 'Restaurant'}">
            <span style="font-size:18px">🍽️</span>
          </div>`;
        new mapboxgl.Marker({ element: vendorEl, anchor: 'center' })
          .setLngLat([vendorLng, vendorLat])
          .setPopup(new mapboxgl.Popup({ offset: 20 }).setHTML(
            `<div style="padding:4px 8px;font-weight:600;font-size:13px">${vendorName || 'Restaurant'}</div>`
          ))
          .addTo(map);
      }

      // ── Add delivery destination marker ──────────────────────────
      if (deliveryLat != null && deliveryLng != null) {
        const destEl = document.createElement('div');
        destEl.innerHTML = `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:28px;height:28px;background:#ef4444;border-radius:50% 50% 50% 0;
              border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3);transform:rotate(-45deg);
              display:flex;align-items:center;justify-content:center;">
              <span style="transform:rotate(45deg);font-size:12px;color:#fff;font-weight:bold">📍</span>
            </div>
            <div style="width:2px;height:6px;background:#ef4444;margin-top:-2px;"></div>
          </div>`;
        new mapboxgl.Marker({ element: destEl, anchor: 'bottom' })
          .setLngLat([deliveryLng, deliveryLat])
          .setPopup(new mapboxgl.Popup({ offset: 20 }).setHTML(
            `<div style="padding:4px 8px;font-weight:600;font-size:13px">📍 Delivery Location</div>`
          ))
          .addTo(map);
      }

      // ── Add extra markers (runner map overview) ──────────────────
      extraMarkers.forEach((em, idx) => {
        const el = document.createElement('div');
        const color = em.color || '#8B5CF6';
        el.innerHTML = `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="background:${color};color:#fff;font-size:10px;font-weight:700;
              padding:3px 8px;border-radius:12px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);
              white-space:nowrap;">${em.label || `#${idx + 1}`}</div>
            <div style="width:2px;height:6px;background:${color};margin-top:-1px;"></div>
          </div>`;
        new mapboxgl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([em.lng, em.lat])
          .addTo(map);
      });

      // ── Route line sources ───────────────────────────────────────
      map.addSource('route', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} },
      });
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#2563eb', 'line-width': 5, 'line-opacity': 0.85 },
      });

      // Multi-stop route: vendor → driver (dashed orange for pickup leg)
      map.addSource('route-pickup', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} },
      });
      map.addLayer({
        id: 'route-pickup-line',
        type: 'line',
        source: 'route-pickup',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#f97316', 'line-width': 4, 'line-dasharray': [2, 1], 'line-opacity': 0.7 },
      });

      // Dashed fallback layer
      map.addSource('route-fallback', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} },
      });
      map.addLayer({
        id: 'route-fallback-line',
        type: 'line',
        source: 'route-fallback',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#93c5fd', 'line-width': 3, 'line-dasharray': [2, 2], 'line-opacity': 0.5 },
      });

      // ── Fit bounds to show all points ────────────────────────────
      const bounds = new mapboxgl.LngLatBounds();
      if (vendorLat != null && vendorLng != null && !hideVendor) bounds.extend([vendorLng, vendorLat]);
      if (deliveryLat != null && deliveryLng != null) bounds.extend([deliveryLng, deliveryLat]);
      extraMarkers.forEach((em) => bounds.extend([em.lng, em.lat]));
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, { padding: 60, maxZoom: 15 });
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      driverMarkerRef.current = null;
      driverElRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryLat, deliveryLng, vendorLat, vendorLng, vendorName]);

  // ── Toggle dark mode style ────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !mapReady) return;
    const currentStyle = mapRef.current.getStyle()?.sprite;
    const isDark = typeof currentStyle === 'string' && currentStyle.includes('dark');
    if (darkMode && !isDark) {
      mapRef.current.setStyle(MAP_STYLES.dark);
    } else if (!darkMode && isDark) {
      mapRef.current.setStyle(MAP_STYLES.streets);
    }
  }, [darkMode, mapReady]);

  // ── Toggle traffic layer visibility ───────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !mapReady) return;
    const map = mapRef.current;
    if (map.getLayer('traffic-layer')) {
      map.setLayoutProperty('traffic-layer', 'visibility', trafficVisible ? 'visible' : 'none');
    }
  }, [trafficVisible, mapReady]);

  // ── Update driver marker when driverPos changes ───────────────────
  useEffect(() => {
    if (!mapRef.current || !mapReady || !driverPos) return;
    const map = mapRef.current;

    // Create or update driver marker
    if (!driverMarkerRef.current) {
      const driverEl = document.createElement('div');
      driverEl.className = 'driver-marker-live';
      driverEl.innerHTML = `
        <div style="position:relative;display:flex;align-items:center;justify-content:center;">
          <div class="driver-pulse-ring" style="position:absolute;width:44px;height:44px;
            border-radius:50%;background:rgba(59,130,246,0.25);animation:driverPulse 2s ease-out infinite;"></div>
          <div class="driver-icon-inner" style="width:32px;height:32px;background:#2563eb;border-radius:50%;border:3px solid #fff;
            box-shadow:0 2px 10px rgba(37,99,235,0.5);display:flex;align-items:center;justify-content:center;
            z-index:1;position:relative;transition:transform 0.5s ease;">
            <span style="font-size:16px">🛵</span>
          </div>
        </div>`;
      driverElRef.current = driverEl;

      // Add CSS animation if not already present
      if (!document.getElementById('driver-pulse-css')) {
        const style = document.createElement('style');
        style.id = 'driver-pulse-css';
        style.textContent = `
          @keyframes driverPulse {
            0% { transform: scale(0.8); opacity: 1; }
            100% { transform: scale(2.2); opacity: 0; }
          }
        `;
        document.head.appendChild(style);
      }

      driverMarkerRef.current = new mapboxgl.Marker({ element: driverEl, anchor: 'center' })
        .setLngLat([driverPos.lng, driverPos.lat])
        .addTo(map);
    } else {
      // ── Smooth animation to new position ─────────────────────────
      animateMarkerTo(driverMarkerRef.current, driverPos.lng, driverPos.lat, 1000);
    }

    // ── Apply heading rotation to driver icon ──────────────────────
    if (driverHeading != null && driverElRef.current) {
      const inner = driverElRef.current.querySelector('.driver-icon-inner') as HTMLElement;
      if (inner) {
        inner.style.transform = `rotate(${driverHeading}deg)`;
      }
    }

    // ── Multi-stop route: vendor → driver → delivery ───────────────
    const routeCoords: [number, number][] = [];
    if (vendorLat != null && vendorLng != null && !hideVendor) routeCoords.push([vendorLng, vendorLat]);
    routeCoords.push([driverPos.lng, driverPos.lat]);
    if (deliveryLat != null && deliveryLng != null) routeCoords.push([deliveryLng, deliveryLat]);

    // Navigation route: driver → delivery
    const navCoords: [number, number][] = [[driverPos.lng, driverPos.lat]];
    if (deliveryLat != null && deliveryLng != null) navCoords.push([deliveryLng, deliveryLat]);

    // Pickup leg: vendor → driver (if vendor visible)
    const pickupCoords: [number, number][] = [];
    if (vendorLat != null && vendorLng != null && !hideVendor) {
      pickupCoords.push([vendorLng, vendorLat], [driverPos.lng, driverPos.lat]);
    }

    const isFirstRouteFetch = lastRouteFetchRef.current === 0;

    if (routeCoords.length >= 2) {
      // Always show dashed straight-line fallback immediately
      const fallbackSource = map.getSource('route-fallback') as mapboxgl.GeoJSONSource | undefined;
      if (fallbackSource) {
        fallbackSource.setData({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: routeCoords },
          properties: {},
        });
      }

      // Fetch real road route — immediate on first load, then throttled to 15s
      const now = Date.now();
      if (isFirstRouteFetch || now - lastRouteFetchRef.current > 15_000) {
        lastRouteFetchRef.current = now;
        if (routeFetchRef.current) routeFetchRef.current.abort();
        const controller = new AbortController();
        routeFetchRef.current = controller;

        const fetchCoords = navCoords.length >= 2 ? navCoords : routeCoords;
        fetchRoute(fetchCoords, { overview: 'full', steps: true, signal: controller.signal }).then((result) => {
          if (result && result.coordinates.length > 0 && mapRef.current) {
            const routeSource = mapRef.current.getSource('route') as mapboxgl.GeoJSONSource | undefined;
            if (routeSource) {
              routeSource.setData({
                type: 'Feature',
                geometry: { type: 'LineString', coordinates: result.coordinates },
                properties: {},
              });
            }
            setRouteInfo({ distanceKm: result.distanceKm, durationMin: result.durationMinutes });
            onRouteUpdate?.({
              distanceKm: result.distanceKm,
              durationMin: result.durationMinutes,
              steps: result.steps.length > 0 ? result.steps : undefined,
            });
          }
        });

        // Also fetch pickup leg route (vendor → driver) for multi-stop visualization
        if (pickupCoords.length >= 2) {
          fetchRoute(pickupCoords, { overview: 'full', steps: false, signal: controller.signal }).then((result) => {
            if (result && result.coordinates.length > 0 && mapRef.current) {
              const pickupSource = mapRef.current.getSource('route-pickup') as mapboxgl.GeoJSONSource | undefined;
              if (pickupSource) {
                pickupSource.setData({
                  type: 'Feature',
                  geometry: { type: 'LineString', coordinates: result.coordinates },
                  properties: {},
                });
              }
            }
          });
        }
      }
    }

    // Follow driver if enabled
    if (followDriver && !userPanned) {
      const bounds = new mapboxgl.LngLatBounds();
      if (vendorLat != null && vendorLng != null && !hideVendor) bounds.extend([vendorLng, vendorLat]);
      bounds.extend([driverPos.lng, driverPos.lat]);
      if (deliveryLat != null && deliveryLng != null) bounds.extend([deliveryLng, deliveryLat]);
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, { padding: 50, maxZoom: 15, duration: 1000 });
      }
    } else if (isFirstRouteFetch) {
      const bounds = new mapboxgl.LngLatBounds();
      if (vendorLat != null && vendorLng != null && !hideVendor) bounds.extend([vendorLng, vendorLat]);
      bounds.extend([driverPos.lng, driverPos.lat]);
      if (deliveryLat != null && deliveryLng != null) bounds.extend([deliveryLng, deliveryLat]);
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, { padding: 50, maxZoom: 15, duration: 1000 });
      }
    }

    // Arrival detection
    if (deliveryLat != null && deliveryLng != null) {
      const arrivalDist = haversineKm(driverPos.lat, driverPos.lng, deliveryLat, deliveryLng);
      if (arrivalDist < ARRIVAL_THRESHOLD_KM && !arrived) {
        setArrived(true);
      } else if (arrivalDist >= ARRIVAL_THRESHOLD_KM + 0.1) {
        setArrived(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverPos, driverHeading, mapReady, vendorLat, vendorLng, deliveryLat, deliveryLng, hideVendor, arrived, followDriver, userPanned]);

  // ── Recenter handler ──────────────────────────────────────────────
  const handleRecenter = useCallback(() => {
    if (!mapRef.current) return;
    setFollowDriver(true);
    setUserPanned(false);

    const bounds = new mapboxgl.LngLatBounds();
    if (driverPos) bounds.extend([driverPos.lng, driverPos.lat]);
    if (vendorLat != null && vendorLng != null && !hideVendor) bounds.extend([vendorLng, vendorLat]);
    if (deliveryLat != null && deliveryLng != null) bounds.extend([deliveryLng, deliveryLat]);
    if (!bounds.isEmpty()) {
      mapRef.current.fitBounds(bounds, { padding: 50, maxZoom: 15, duration: 800 });
    }
  }, [driverPos, vendorLat, vendorLng, deliveryLat, deliveryLng, hideVendor]);

  // Distance badge — prefer road-based routeInfo, fallback to Haversine
  const distanceKm = routeInfo
    ? routeInfo.distanceKm
    : driverPos != null && deliveryLat != null && deliveryLng != null
      ? haversineKm(driverPos.lat, driverPos.lng, deliveryLat, deliveryLng)
      : null;
  const etaMin = routeInfo?.durationMin ?? null;

  if (!deliveryLat && !vendorLat) {
    return (
      <div
        className={`bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center text-gray-400 text-sm ${className}`}
        style={{ minHeight: '220px' }}
      >
        Map unavailable — coordinates not set
      </div>
    );
  }

  return (
    <div className={`rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 shadow-sm ${className}`}>
      {/* Live status bar */}
      <div className={`flex items-center justify-between px-3 py-2 ${
        driverPos ? 'bg-green-50 dark:bg-green-900/20 border-b border-green-100 dark:border-green-800' :
        'bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700'
      }`}>
        <span className={`flex items-center gap-1.5 text-xs font-medium ${
          driverPos ? 'text-green-700 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'
        }`}>
          {driverPos ? (
            <>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500" />
              </span>
              {isDriverView ? 'Your location' : 'Driver location live'}
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
              </svg>
              {isDriverView ? 'Getting your location…' : 'Waiting for driver position…'}
            </>
          )}
        </span>
        {distanceKm != null && (
          <span className="text-xs font-semibold text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-900/40 px-2 py-0.5 rounded-full">
            {formatDistance(distanceKm)} {isDriverView ? 'to delivery' : 'away'}
            {etaMin != null && ` · ${etaMin} min`}
          </span>
        )}
      </div>

      {/* Order status timeline overlay */}
      {orderStatus && !isDriverView && (
        <OrderStatusTimeline status={orderStatus} />
      )}

      {/* Arrival animation */}
      {arrived && (
        <div className="px-3 py-2 bg-green-500 text-white text-center text-sm font-bold animate-pulse border-b border-green-600">
          🎉 Driver has arrived at the delivery location!
        </div>
      )}

      {/* Map container with overlays */}
      <div className="relative">
        {/* Loading skeleton */}
        {!mapReady && (
          <div className="absolute inset-0 z-10 bg-gray-100 animate-pulse flex items-center justify-center" style={{ height: '300px' }}>
            <div className="flex flex-col items-center gap-2 text-gray-400">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
              <span className="text-xs font-medium">Loading map...</span>
            </div>
          </div>
        )}

        <div ref={mapContainer} style={{ height: '300px', width: '100%' }} />

        {/* Control overlay — top-left */}
        {mapReady && (
          <div className="absolute top-2 left-2 z-10 flex flex-col gap-1.5">
            {/* Traffic toggle */}
            {showTrafficToggle && (
              <button
                onClick={() => setTrafficVisible((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium shadow-md transition-colors ${
                  trafficVisible
                    ? 'bg-green-600 text-white'
                    : 'bg-white/90 text-gray-700 hover:bg-white'
                }`}
                title="Toggle traffic layer"
              >
                🚦 Traffic {trafficVisible ? 'ON' : 'OFF'}
              </button>
            )}

            {/* Dark mode toggle */}
            <button
              onClick={() => setDarkMode((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium shadow-md transition-colors ${
                darkMode
                  ? 'bg-gray-800 text-yellow-300'
                  : 'bg-white/90 text-gray-700 hover:bg-white'
              }`}
              title="Toggle dark mode"
            >
              {darkMode ? '☀️ Light' : '🌙 Dark'}
            </button>
          </div>
        )}

        {/* Recenter button — bottom-right */}
        {mapReady && userPanned && driverPos && (
          <button
            onClick={handleRecenter}
            className="absolute bottom-3 right-3 z-10 bg-white/95 dark:bg-gray-800/95 text-primary-600 dark:text-primary-400 
              px-3 py-2 rounded-full shadow-lg text-xs font-semibold flex items-center gap-1.5 
              hover:bg-white dark:hover:bg-gray-700 transition-all border border-gray-200 dark:border-gray-600"
            title="Re-center map on driver"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Recenter
          </button>
        )}
      </div>

      {vendorName && (
        <div className="px-3 py-2 bg-white dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
          <span>🍽️</span>
          Delivering from <span className="font-medium text-gray-700 dark:text-gray-300">{vendorName}</span>
        </div>
      )}
    </div>
  );
}

// ── Order Status Timeline Component ─────────────────────────────────
function OrderStatusTimeline({ status }: { status: string }) {
  const steps = [
    { key: 'PLACED', label: 'Placed', icon: '📝' },
    { key: 'ACCEPTED', label: 'Accepted', icon: '✅' },
    { key: 'PREPARING', label: 'Preparing', icon: '👨‍🍳' },
    { key: 'READY', label: 'Ready', icon: '📦' },
    { key: 'PICKED_UP', label: 'Picked Up', icon: '🛵' },
    { key: 'ENROUTE', label: 'On the Way', icon: '🚀' },
    { key: 'DELIVERED', label: 'Delivered', icon: '🎉' },
  ];

  const effectiveStatus = status === 'ASSIGNED' ? 'READY' : status;
  const currentIdx = steps.findIndex((s) => s.key === effectiveStatus);

  if (currentIdx < 0 || ['CANCELLED', 'REJECTED'].includes(status)) return null;

  return (
    <div className="px-3 py-2.5 bg-white/95 dark:bg-gray-900/95 border-b border-gray-200 dark:border-gray-700">
      <div className="flex items-center gap-1">
        {steps.map((step, idx) => {
          const isCompleted = idx < currentIdx;
          const isCurrent = idx === currentIdx;
          return (
            <div key={step.key} className="flex items-center flex-1 min-w-0">
              <div className="flex flex-col items-center w-full">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all ${
                    isCompleted
                      ? 'bg-green-500 text-white'
                      : isCurrent
                        ? 'bg-primary-500 text-white ring-2 ring-primary-200 scale-110'
                        : 'bg-gray-200 dark:bg-gray-700 text-gray-400'
                  }`}
                >
                  {isCompleted ? '✓' : step.icon}
                </div>
                <span
                  className={`text-[9px] mt-0.5 truncate w-full text-center leading-tight ${
                    isCurrent ? 'font-bold text-primary-600 dark:text-primary-400' : isCompleted ? 'text-green-600' : 'text-gray-400 dark:text-gray-500'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div className={`h-0.5 flex-1 mx-0.5 rounded ${
                  idx < currentIdx ? 'bg-green-500' : 'bg-gray-200 dark:bg-gray-700'
                }`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
