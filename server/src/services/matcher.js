import { COIMBATORE_LOCATIONS, haversineKm } from './locations.js';
import { calculateFareQuote } from './fareEngine.js';

// Privacy-safe route-corridor co-rider pool around Coimbatore
const CORIDOR_PROFILES = [
  { id: 'cr-1', initials: 'PR', pickup: 'Gandhipuram', dest: 'Airport', offsetMin: 5, seats: 1, pref: 'Quiet Ride' },
  { id: 'cr-2', initials: 'SK', pickup: 'Peelamedu', dest: 'Airport', offsetMin: 8, seats: 1, pref: 'Any Co-Rider' },
  { id: 'cr-3', initials: 'DM', pickup: 'RS Puram', dest: 'Saravanampatti', offsetMin: 10, seats: 1, pref: 'Work Commute' },
  { id: 'cr-4', initials: 'NV', pickup: 'Avinashi Road', dest: 'Saravanampatti', offsetMin: 12, seats: 2, pref: 'Student Friendly' },
  { id: 'cr-5', initials: 'KR', pickup: 'Town Hall', dest: 'Singanallur', offsetMin: 7, seats: 1, pref: 'Eco Shared' },
  { id: 'cr-6', initials: 'AS', pickup: 'Coimbatore Railway Station', dest: 'Peelamedu', offsetMin: 6, seats: 1, pref: 'Women Preferred' },
  { id: 'cr-7', initials: 'VT', pickup: 'Saibaba Colony', dest: 'Race Course', offsetMin: 9, seats: 1, pref: 'Quiet Ride' },
  { id: 'cr-8', initials: 'MP', pickup: 'Ukkadam', dest: 'Gandhipuram', offsetMin: 4, seats: 1, pref: 'Any Co-Rider' },
];

function getArea(name) {
  return COIMBATORE_LOCATIONS.find((l) => l.name.toLowerCase() === String(name).toLowerCase()) || COIMBATORE_LOCATIONS[0];
}

function bearingDeg(lat1, lng1, lat2, lng2) {
  const y = Math.sin(((lng2 - lng1) * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.cos(((lng2 - lng1) * Math.PI) / 180);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function angleDiff(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

export function findCompatibleCoRiders({ pickup, dest, vehicleType = 'car', partySize = 1, maxCapacity = 4 }) {
  const remainingSeats = Math.max(0, maxCapacity - Number(partySize));
  if (remainingSeats <= 0) {
    return {
      matches: [],
      summary: 'No spare seats available in your selected vehicle for co-rider matching.',
    };
  }

  const reqBearing = bearingDeg(pickup.lat, pickup.lng, dest.lat, dest.lng);
  const reqDist = Math.max(1, haversineKm(pickup.lat, pickup.lng, dest.lat, dest.lng));
  const now = Date.now();

  const scored = CORIDOR_PROFILES.map((profile) => {
    const pLoc = getArea(profile.pickup);
    const dLoc = getArea(profile.dest);

    const pickupProxKm = haversineKm(pickup.lat, pickup.lng, pLoc.lat, pLoc.lng);
    const destProxKm = haversineKm(dest.lat, dest.lng, dLoc.lat, dLoc.lng);
    const candBearing = bearingDeg(pLoc.lat, pLoc.lng, dLoc.lat, dLoc.lng);
    const headingDelta = angleDiff(reqBearing, candBearing);

    // Detour ratio check: real route compatibility, not just name matching
    const combinedKm =
      haversineKm(pickup.lat, pickup.lng, pLoc.lat, pLoc.lng) +
      haversineKm(pLoc.lat, pLoc.lng, dLoc.lat, dLoc.lng) +
      haversineKm(dLoc.lat, dLoc.lng, dest.lat, dest.lng);
    const detourRatio = combinedKm / reqDist;

    let score = 100;
    score -= Math.min(35, pickupProxKm * 4.5);
    score -= Math.min(35, destProxKm * 4.0);
    score -= Math.min(20, headingDelta / 4.5);
    score -= Math.min(18, Math.max(0, detourRatio - 1.1) * 14);
    if (profile.seats > remainingSeats) score -= 40;

    const compatibilityScore = Math.max(38, Math.min(98, Math.round(score)));
    const departure = new Date(now + profile.offsetMin * 60000);

    const quote = calculateFareQuote({
      pickup,
      dest,
      vehicleType,
      partySize,
      isShared: true,
      sharedPassengers: 1,
    });

    return {
      id: profile.id,
      matchedProfileLabel: profile.initials,
      preferenceTag: profile.pref,
      pickupArea: pLoc.name,
      pickupLat: pLoc.lat,
      pickupLng: pLoc.lng,
      destArea: dLoc.name,
      destLat: dLoc.lat,
      destLng: dLoc.lng,
      pickupDistanceKm: Number(pickupProxKm.toFixed(1)),
      destDistanceKm: Number(destProxKm.toFixed(1)),
      bearingDeltaDeg: Math.round(headingDelta),
      detourFactor: Number(detourRatio.toFixed(2)),
      departureTime: departure.toISOString(),
      departureInMin: profile.offsetMin,
      seatsRequired: profile.seats,
      fitsRemainingSeats: profile.seats <= remainingSeats,
      compatibilityScore,
      estimatedIndividualFare: Math.round(quote.breakdown.totalEstimatedFare / Math.max(1, partySize)),
      estimatedSavingsVsSolo: quote.breakdown.sharedDiscount,
      privacyNotice: 'Contact details remain protected until both riders confirm and consent.',
    };
  })
    .filter((m) => m.fitsRemainingSeats)
    .sort((a, b) => b.compatibilityScore - a.compatibilityScore)
    .slice(0, 4);

  return {
    matches: scored,
    summary:
      scored.length > 0
        ? `${scored.length} compatible passenger corridor${scored.length > 1 ? 's' : ''} found along a similar route.`
        : 'No compatible co-riders currently match your remaining seat capacity.',
  };
}
