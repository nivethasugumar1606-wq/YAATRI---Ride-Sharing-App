export const COIMBATORE_AREAS = [
  { id: 'gandhipuram', name: 'Gandhipuram', lat: 11.0183, lng: 76.9685, zone: 'Central' },
  { id: 'peelamedu', name: 'Peelamedu', lat: 11.0285, lng: 77.0029, zone: 'East' },
  { id: 'singanallur', name: 'Singanallur', lat: 10.9985, lng: 77.0272, zone: 'East' },
  { id: 'rs-puram', name: 'RS Puram', lat: 11.0086, lng: 76.9510, zone: 'Central' },
  { id: 'saibaba-colony', name: 'Saibaba Colony', lat: 11.0294, lng: 76.9445, zone: 'North' },
  { id: 'ukkadam', name: 'Ukkadam', lat: 10.9901, lng: 76.9614, zone: 'South' },
  { id: 'town-hall', name: 'Town Hall', lat: 10.9958, lng: 76.9647, zone: 'Central' },
  { id: 'saravanampatti', name: 'Saravanampatti', lat: 11.0797, lng: 76.9997, zone: 'North' },
  { id: 'avinashi-road', name: 'Avinashi Road', lat: 11.0209, lng: 76.9955, zone: 'East' },
  { id: 'race-course', name: 'Race Course', lat: 11.0028, lng: 76.9718, zone: 'Central' },
  { id: 'railway-station', name: 'Coimbatore Railway Station', lat: 10.9974, lng: 76.9668, zone: 'Central' },
  { id: 'airport', name: 'Airport', lat: 11.0300, lng: 77.0434, zone: 'East' },
];

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function findAreaByName(name) {
  return COIMBATORE_AREAS.find((a) => a.name.toLowerCase() === String(name || '').toLowerCase()) || null;
}

export function nearestArea(lat, lng) {
  let best = COIMBATORE_AREAS[0];
  let bestD = Infinity;
  for (const a of COIMBATORE_AREAS) {
    const d = haversineKm(lat, lng, a.lat, a.lng);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return { area: best, distanceKm: bestD };
}
