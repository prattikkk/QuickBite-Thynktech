/**
 * Centralized Mapbox configuration.
 * Single source of truth for the access token and common map settings.
 */

import mapboxgl from 'mapbox-gl';

export const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || '';

// Set Mapbox access token globally
mapboxgl.accessToken = MAPBOX_TOKEN;

/** Map style URLs */
export const MAP_STYLES = {
  streets: 'mapbox://styles/mapbox/streets-v12',
  dark: 'mapbox://styles/mapbox/dark-v11',
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  outdoors: 'mapbox://styles/mapbox/outdoors-v12',
  light: 'mapbox://styles/mapbox/light-v11',
} as const;

/** Default map center (London, UK) — used when no coordinates are available */
export const DEFAULT_CENTER: [number, number] = [-0.118092, 51.509865];

/** Default zoom level */
export const DEFAULT_ZOOM = 14;

/** Delivery-related constants */
export const ARRIVAL_THRESHOLD_KM = 0.2; // 200m
export const NEARBY_THRESHOLD_KM = 0.5; // 500m

/** Re-export mapboxgl for convenience */
export { mapboxgl };
