import { Router } from 'express';
import { COIMBATORE_LOCATIONS, findNearestCoimbatoreArea, reverseGeocodeNominatim } from '../services/locations.js';
import { getCoimbatoreWeather } from '../services/weather.js';
import { env } from '../config/env.js';
import { geocodeLimiter } from '../middleware/rateLimit.js';
import { isValidCoord } from '../middleware/validate.js';

const router = Router();

router.get('/areas', (_req, res) => {
  res.json({ city: 'Coimbatore', areas: COIMBATORE_LOCATIONS });
});

router.get('/reverse', geocodeLimiter, async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!isValidCoord(lat, lng)) {
    return res.status(400).json({ error: 'Invalid latitude or longitude coordinates.' });
  }

  const nearest = findNearestCoimbatoreArea(lat, lng);
  try {
    const geo = await reverseGeocodeNominatim(lat, lng, env.nominatimBaseUrl, env.nominatimUserAgent);
    return res.json({
      source: 'nominatim',
      lat,
      lng,
      detectedArea: geo.label,
      displayName: geo.displayName,
      nearestKnownArea: nearest.area,
      distanceToNearestKm: nearest.distanceKm,
      useDetectedAsCustom: nearest.distanceKm > 4.5,
    });
  } catch (err) {
    return res.json({
      source: 'nearest-fallback',
      lat,
      lng,
      detectedArea: nearest.area.name,
      displayName: `${nearest.area.name}, Coimbatore`,
      nearestKnownArea: nearest.area,
      distanceToNearestKm: nearest.distanceKm,
      useDetectedAsCustom: false,
      notice: `Nominatim unavailable (${err.message}); matched nearest known Coimbatore area.`,
    });
  }
});

router.get('/weather', async (req, res) => {
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const lat = isValidCoord(req.query.lat, req.query.lng) ? Number(req.query.lat) : 11.0168;
  const lng = isValidCoord(req.query.lat, req.query.lng) ? Number(req.query.lng) : 76.9558;
  const weather = await getCoimbatoreWeather({ forceRefresh, lat, lng });
  res.json(weather);
});

export default router;
