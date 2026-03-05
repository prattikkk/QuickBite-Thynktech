/**
 * useDriverLocation hook — Robust foreground live location.
 *
 * Strategy (ordered by priority):
 *  1. Instantly restore last-known position from localStorage (0ms)
 *  2. Fire one-shot getCurrentPosition with low accuracy (~1-3s)
 *  3. Start watchPosition with high accuracy for GPS fix
 *  4. After 2s, if still no fix, try IP geolocation (multi-service)
 *  5. On any geolocation error (including permission denied on HTTP),
 *     always fall back to IP geolocation
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { driverService } from '../services/driver.service';
import { getLocationFromIP } from '../utils/geo';

const LAST_POS_KEY = 'quickbite_driver_last_pos';

function saveLastPosition(lat: number, lng: number) {
  try {
    localStorage.setItem(LAST_POS_KEY, JSON.stringify({ lat, lng, ts: Date.now() }));
  } catch { /* ignore */ }
}

function loadLastPosition(): { lat: number; lng: number } | null {
  try {
    const raw = localStorage.getItem(LAST_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Only use if less than 1 hour old
    if (parsed.lat && parsed.lng && Date.now() - parsed.ts < 3600_000) {
      return { lat: parsed.lat, lng: parsed.lng };
    }
  } catch { /* ignore */ }
  return null;
}

export interface LocationState {
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  timestamp: number | null;
  error: string | null;
  isTracking: boolean;
  permissionState: 'prompt' | 'granted' | 'denied' | 'unknown';
  /** Whether we fell back to low-accuracy or IP geolocation */
  fallbackUsed: 'none' | 'low-accuracy' | 'ip' | 'cached';
}

interface UseDriverLocationOptions {
  enabled?: boolean;
  sendInterval?: number;
  maxAccuracy?: number;
}

const DEFAULT_SEND_INTERVAL = 5000;
const DEFAULT_MAX_ACCURACY = 500;

export const useDriverLocation = ({
  enabled = false,
  sendInterval = DEFAULT_SEND_INTERVAL,
  maxAccuracy = DEFAULT_MAX_ACCURACY,
}: UseDriverLocationOptions = {}) => {
  const [location, setLocation] = useState<LocationState>({
    lat: null,
    lng: null,
    accuracy: null,
    speed: null,
    heading: null,
    timestamp: null,
    error: null,
    isTracking: false,
    permissionState: 'unknown',
    fallbackUsed: 'none',
  });

  const watchIdRef = useRef<number | null>(null);
  const lastSentRef = useRef<number>(0);
  const hasSentOnceRef = useRef<boolean>(false);
  const enabledRef = useRef(enabled);
  const gotRealFixRef = useRef(false);
  const ipAttemptedRef = useRef(false);
  enabledRef.current = enabled;

  // Check permission status
  useEffect(() => {
    if (!navigator.permissions) return;
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((result) => {
        setLocation((prev) => ({ ...prev, permissionState: result.state as LocationState['permissionState'] }));
        result.onchange = () => {
          setLocation((prev) => ({ ...prev, permissionState: result.state as LocationState['permissionState'] }));
        };
      })
      .catch(() => {});
  }, []);

  // Post to backend (throttled)
  const sendLocation = useCallback(
    async (lat: number, lng: number, accuracy: number | null, speed: number | null, heading: number | null) => {
      const now = Date.now();
      const isFirstSample = !hasSentOnceRef.current;
      if (!isFirstSample) {
        if (now - lastSentRef.current < sendInterval) return;
        if (accuracy != null && accuracy > maxAccuracy) return;
      }
      lastSentRef.current = now;
      hasSentOnceRef.current = true;

      try {
        await driverService.updateLocation(lat, lng, accuracy, speed, heading);
      } catch (err) {
        console.error('[useDriverLocation] Failed to post location', err);
      }
    },
    [sendInterval, maxAccuracy],
  );

  // Apply a position (from any source) — updates state + persists + sends to backend
  const applyPosition = useCallback(
    (lat: number, lng: number, accuracy: number | null, speed: number | null, heading: number | null, source: LocationState['fallbackUsed']) => {
      setLocation((prev) => ({
        ...prev,
        lat,
        lng,
        accuracy,
        speed,
        heading,
        timestamp: Date.now(),
        error: null,
        isTracking: true,
        permissionState: source === 'none' || source === 'low-accuracy' ? 'granted' : prev.permissionState,
        fallbackUsed: source,
      }));
      saveLastPosition(lat, lng);
      if (enabledRef.current) {
        sendLocation(lat, lng, accuracy, speed, heading);
      }
    },
    [sendLocation],
  );

  // IP fallback (multi-service, only once)
  const tryIPFallback = useCallback(async () => {
    if (ipAttemptedRef.current) return;
    ipAttemptedRef.current = true;
    console.info('[useDriverLocation] Trying IP geolocation fallback...');

    const ipLoc = await getLocationFromIP();
    if (ipLoc && enabledRef.current) {
      // Only apply if we haven't gotten a real GPS fix in the meantime
      if (!gotRealFixRef.current) {
        console.info('[useDriverLocation] IP fallback succeeded:', ipLoc);
        applyPosition(ipLoc.lat, ipLoc.lng, 5000, null, null, 'ip');
      }
    } else {
      console.warn('[useDriverLocation] IP fallback returned nothing');
    }
  }, [applyPosition]);

  // Main effect: start/stop location tracking
  useEffect(() => {
    if (!enabled) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      hasSentOnceRef.current = false;
      gotRealFixRef.current = false;
      ipAttemptedRef.current = false;
      setLocation((prev) => ({ ...prev, isTracking: false, fallbackUsed: 'none' }));
      return;
    }

    // ─── STEP 1: Instantly restore cached position ─────────────────
    const cached = loadLastPosition();
    if (cached) {
      console.info('[useDriverLocation] Restored cached position:', cached);
      applyPosition(cached.lat, cached.lng, 10000, null, null, 'cached');
    }

    // ─── STEP 2: One-shot getCurrentPosition (fast, low accuracy) ──
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          gotRealFixRef.current = true;
          console.info('[useDriverLocation] One-shot GPS fix!', pos.coords.latitude, pos.coords.longitude);
          applyPosition(
            pos.coords.latitude, pos.coords.longitude,
            pos.coords.accuracy, pos.coords.speed, pos.coords.heading,
            'low-accuracy',
          );
        },
        (err) => {
          console.warn('[useDriverLocation] One-shot failed:', err.message);
          // Don't set error state — watchPosition or IP fallback will handle it
        },
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 },
      );
    }

    // ─── STEP 3: Start watchPosition for continuous GPS tracking ───
    const geoAvailable = 'geolocation' in navigator;

    const onSuccess = (pos: GeolocationPosition) => {
      gotRealFixRef.current = true;
      applyPosition(
        pos.coords.latitude, pos.coords.longitude,
        pos.coords.accuracy, pos.coords.speed, pos.coords.heading,
        'none',
      );
    };

    const onError = (err: GeolocationPositionError) => {
      console.warn('[useDriverLocation] watchPosition error:', err.code, err.message);

      // Always try IP fallback on any error (including PERMISSION_DENIED,
      // which fires automatically on HTTP non-localhost contexts)
      tryIPFallback();

      if (err.code === err.PERMISSION_DENIED) {
        setLocation((prev) => ({
          ...prev,
          error: prev.lat ? null : 'Location permission denied — using approximate location',
          isTracking: prev.lat != null, // keep tracking if we have a fallback position
          permissionState: 'denied',
        }));
        return;
      }

      setLocation((prev) => ({
        ...prev,
        error: prev.lat ? null : (err.code === err.TIMEOUT ? 'Location request timed out' : 'Position unavailable'),
        isTracking: prev.lat != null,
      }));
    };

    if (geoAvailable) {
      const id = navigator.geolocation.watchPosition(onSuccess, onError, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 5000,
      });
      watchIdRef.current = id;
      setLocation((prev) => ({ ...prev, isTracking: true, error: null }));
    } else {
      // Geolocation API completely unavailable
      tryIPFallback();
    }

    // ─── STEP 4: Proactive IP fallback after 2s if no real fix ─────
    const earlyFallbackTimer = setTimeout(() => {
      if (!gotRealFixRef.current && enabledRef.current) {
        console.info('[useDriverLocation] No GPS fix after 2s — triggering IP fallback');
        tryIPFallback();
      }
    }, 2000);

    return () => {
      clearTimeout(earlyFallbackTimer);
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [enabled, applyPosition, tryIPFallback]);

  return location;
};

export default useDriverLocation;
