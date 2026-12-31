export const COIMBATORE_LOCATIONS = [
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

export const VEHICLE_CATALOG = {
  auto: { id: 'auto', name: 'Auto', capacity: 3, baseFare: 30, perKm: 13, perMin: 1.2, comfort: 6, ecoScore: 8.5, ecoRating: 'Eco Friendly', etaBase: 3, image: '/images/vehicle-auto.jpg' },
  car: { id: 'car', name: 'Car', capacity: 4, baseFare: 50, perKm: 17, perMin: 1.8, comfort: 8, ecoScore: 7.0, ecoRating: 'Low Emission', etaBase: 4, image: '/images/vehicle-car.jpg' },
  suv: { id: 'suv', name: 'SUV', capacity: 6, baseFare: 85, perKm: 24, perMin: 2.4, comfort: 9, ecoScore: 6.2, ecoRating: 'Hybrid Eco', etaBase: 6, image: '/images/vehicle-suv.jpg' },
  taxi: { id: 'taxi', name: 'Taxi', capacity: 4, baseFare: 55, perKm: 18, perMin: 1.8, comfort: 8, ecoScore: 7.2, ecoRating: 'Standard CNG', etaBase: 5, image: '/images/vehicle-taxi.jpg' },
  bike: { id: 'bike', name: 'Bike', capacity: 1, baseFare: 20, perKm: 8, perMin: 0.8, comfort: 6, ecoScore: 9.8, ecoRating: 'Zero Emission EV', etaBase: 2, image: '/images/vehicle-bike.jpg' },
  van: { id: 'van', name: 'Van', capacity: 8, baseFare: 120, perKm: 29, perMin: 2.8, comfort: 9, ecoScore: 7.5, ecoRating: 'Shared Efficiency', etaBase: 8, image: '/images/vehicle-van.jpg' },
  ev: { id: 'ev', name: 'EV', capacity: 4, baseFare: 60, perKm: 15, perMin: 1.5, comfort: 9, ecoScore: 9.6, ecoRating: 'Zero Emission EV', etaBase: 5, image: '/images/vehicle-ev.jpg' },
};

export function toRad(deg) {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function findNearestCoimbatoreArea(lat, lng) {
  let closest = COIMBATORE_LOCATIONS[0];
  let bestDist = Infinity;
  for (const loc of COIMBATORE_LOCATIONS) {
    const d = haversineKm(lat, lng, loc.lat, loc.lng);
    if (d < bestDist) {
      bestDist = d;
      closest = loc;
    }
  }
  return { area: closest, distanceKm: Number(bestDist.toFixed(2)) };
}

export function buildRouteAlternatives(pickup, dest) {
  const straightKm = Math.max(0.8, haversineKm(pickup.lat, pickup.lng, dest.lat, dest.lng));
  const roadKm = straightKm * 1.28;

  const midLat = (pickup.lat + dest.lat) / 2;
  const midLng = (pickup.lng + dest.lng) / 2;
  const perpLat = -(dest.lng - pickup.lng) * 0.14;
  const perpLng = (dest.lat - pickup.lat) * 0.14;

  return {
    fastest: {
      id: 'fastest',
      label: 'Fastest Route',
      distanceKm: Number(roadKm.toFixed(2)),
      durationMin: Math.max(6, Math.round(roadKm * 2.5)),
      description: 'Balances main arterials such as Avinashi Rd & Trichy Rd.',
      waypoints: [
        [pickup.lat, pickup.lng],
        [Number((midLat + perpLat * 0.35).toFixed(5)), Number((midLng + perpLng * 0.35).toFixed(5))],
        [dest.lat, dest.lng],
      ],
    },
    shortest: {
      id: 'shortest',
      label: 'Shortest Route',
      distanceKm: Number((roadKm * 0.92).toFixed(2)),
      durationMin: Math.max(7, Math.round(roadKm * 2.9)),
      description: 'Minimum distance through inner city connectors.',
      waypoints: [
        [pickup.lat, pickup.lng],
        [Number((midLat - perpLat * 0.25).toFixed(5)), Number((midLng - perpLng * 0.25).toFixed(5))],
        [dest.lat, dest.lng],
      ],
    },
    budget: {
      id: 'budget',
      label: 'Budget Route',
      distanceKm: Number((roadKm * 0.96).toFixed(2)),
      durationMin: Math.max(8, Math.round(roadKm * 3.1)),
      description: 'Fuel-efficient route ideal for co-rider pickups.',
      waypoints: [
        [pickup.lat, pickup.lng],
        [Number((midLat + perpLat * 0.75).toFixed(5)), Number((midLng + perpLng * 0.75).toFixed(5))],
        [dest.lat, dest.lng],
      ],
    },
  };
}

let lastNominatimCall = 0;

export async function reverseGeocodeNominatim(lat, lng, baseUrl, userAgent) {
  const now = Date.now();
  const minGapMs = 1100;
  if (now - lastNominatimCall < minGapMs) {
    await new Promise((r) => setTimeout(r, minGapMs - (now - lastNominatimCall)));
  }
  lastNominatimCall = Date.now();

  const url = `${baseUrl}/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=15&addressdetails=1`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': userAgent, Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) {
    throw new Error(`Nominatim responded with ${resp.status}`);
  }
  const data = await resp.json();
  const addr = data.address || {};
  const label =
    addr.suburb ||
    addr.neighbourhood ||
    addr.city_district ||
    addr.road ||
    addr.town ||
    addr.city ||
    data.name ||
    'Detected Location';
  return {
    label,
    displayName: data.display_name || label,
    raw: addr,
  };
}
