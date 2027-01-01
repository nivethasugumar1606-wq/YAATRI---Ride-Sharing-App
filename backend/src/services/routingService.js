const axios = require('axios');
const env = require('../config/env');

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calculate actual road route between ordered waypoints: [{ lat, lng }, ...]
 * Uses Google Directions API when GOOGLE_MAPS_API_KEY is set, otherwise OSRM.
 */
async function calculateRoute(waypoints) {
  if (!waypoints || waypoints.length < 2) {
    return { distanceKm: 0, durationMin: 0, polyline: [], source: 'none' };
  }

  // 1. Google Maps Directions API (if configured)
  if (env.googleMapsApiKey) {
    try {
      const origin = `${waypoints[0].lat},${waypoints[0].lng}`;
      const destination = `${waypoints[waypoints.length - 1].lat},${waypoints[waypoints.length - 1].lng}`;
      const mids = waypoints.slice(1, -1).map((w) => `${w.lat},${w.lng}`).join('|');
      const params = { origin, destination, key: env.googleMapsApiKey };
      if (mids) params.waypoints = mids;

      const resp = await axios.get('https://maps.googleapis.com/maps/api/directions/json', {
        params,
        timeout: 6000,
      });

      if (resp.data.status === 'OK' && resp.data.routes.length > 0) {
        const route = resp.data.routes[0];
        let totalMeters = 0;
        let totalSeconds = 0;
        for (const leg of route.legs) {
          totalMeters += leg.distance.value;
          totalSeconds += leg.duration.value;
        }
        return {
          distanceKm: Number((totalMeters / 1000).toFixed(2)),
          durationMin: Math.max(1, Math.round(totalSeconds / 60)),
          polyline: waypoints.map((w) => [w.lat, w.lng]),
          overviewPolyline: route.overview_polyline?.points || null,
          source: 'google_maps',
        };
      }
    } catch (err) {
      console.warn('[Routing] Google Maps fallback to OSRM:', err.message);
    }
  }

  // 2. OSRM Public Driving Router (real road network distance & geometry)
  try {
    const coords = waypoints.map((w) => `${w.lng},${w.lat}`).join(';');
    const url = `${env.osrmBaseUrl}/route/v1/driving/${coords}?overview=full&geometries=geojson`;
    const resp = await axios.get(url, { timeout: 6000 });

    if (resp.data && resp.data.code === 'Ok' && resp.data.routes.length > 0) {
      const route = resp.data.routes[0];
      const polyline = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
      return {
        distanceKm: Number((route.distance / 1000).toFixed(2)),
        durationMin: Math.max(1, Math.round(route.duration / 60)),
        polyline,
        source: 'osrm',
      };
    }
  } catch (err) {
    console.warn('[Routing] OSRM unreachable, using road-factor haversine fallback:', err.message);
  }

  // 3. Offline road-factor fallback (only if external routing is unreachable)
  let straightKm = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    straightKm += haversineKm(
      waypoints[i].lat,
      waypoints[i].lng,
      waypoints[i + 1].lat,
      waypoints[i + 1].lng
    );
  }
  const roadEstimateKm = Number((straightKm * 1.28).toFixed(2));
  const durationMin = Math.max(2, Math.round((roadEstimateKm / 28) * 60));

  return {
    distanceKm: roadEstimateKm,
    durationMin,
    polyline: waypoints.map((w) => [w.lat, w.lng]),
    source: 'haversine_fallback',
  };
}

module.exports = {
  haversineKm,
  calculateRoute,
};
