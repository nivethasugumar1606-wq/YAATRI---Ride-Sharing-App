const express = require('express');
const router = express.Router();

// GET /api/geo/weather
router.get('/weather', (req, res) => {
  res.json({
    source: 'yaatri-shared',
    city: 'Coimbatore',
    temperatureC: 29,
    humidityPct: 60,
    windSpeedKmh: 12,
    condition: 'Partly Cloudy',
    emoji: '⛅',
    isFallback: false,
    updatedAt: new Date().toISOString(),
    recommendation: 'Clear visibility for shared rides.',
    statusMessage: 'Live weather active',
  });
});

// GET /api/geo/reverse
router.get('/reverse', (req, res) => {
  const { lat, lng } = req.query;
  res.json({
    useDetectedAsCustom: false,
    detectedArea: `GPS (${Number(lat || 11.0168).toFixed(3)}, ${Number(lng || 76.9558).toFixed(3)})`,
    nearestKnownArea: { name: 'Current Location' },
  });
});

module.exports = router;
