const { calculateRoute, haversineKm } = require('./routingService');
const { calculateSharedFare } = require('./fareService');

function bearingVector(lat1, lng1, lat2, lng2) {
  const dLat = lat2 - lat1;
  const dLng = (lng2 - lng1) * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  const mag = Math.hypot(dLat, dLng) || 1;
  return { x: dLng / mag, y: dLat / mag };
}

function directionCosineSimilarity(v1, v2) {
  return v1.x * v2.x + v1.y * v2.y;
}

/**
 * Evaluate if a new passenger ride request is compatible with an active shared ride
 * and compute optimal pickup/dropoff order, detour, and fair shared fare.
 */
async function evaluateSharedCompatibility(activeRide, driverLocation, candidateRequest) {
  const activeBookings = (activeRide.bookings || []).filter(
    (b) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status)
  );

  // Check seat capacity first
  if (candidateRequest.seatsRequired > activeRide.availableSeats) {
    return {
      compatible: false,
      reason: `Insufficient seats: requires ${candidateRequest.seatsRequired}, available ${activeRide.availableSeats}`,
    };
  }

  // Build current remaining stops for existing passengers
  const currentWaypoints = [{ lat: driverLocation.lat, lng: driverLocation.lng }];
  for (const b of activeBookings) {
    if (['ACCEPTED', 'DRIVER_ARRIVING'].includes(b.status)) {
      currentWaypoints.push({ lat: b.pickupLat, lng: b.pickupLng, type: 'pickup', bookingId: b.id });
    }
    currentWaypoints.push({ lat: b.destinationLat, lng: b.destinationLng, type: 'dropoff', bookingId: b.id });
  }

  const originalRoute = await calculateRoute(currentWaypoints);

  // Direction compatibility check against primary active leg
  const primary = activeBookings[0];
  let cosineSim = 1;
  if (primary) {
    const vExisting = bearingVector(
      driverLocation.lat,
      driverLocation.lng,
      primary.destinationLat,
      primary.destinationLng
    );
    const vCandidate = bearingVector(
      candidateRequest.pickupLat,
      candidateRequest.pickupLng,
      candidateRequest.destinationLat,
      candidateRequest.destinationLng
    );
    cosineSim = directionCosineSimilarity(vExisting, vCandidate);
  }

  // Candidate's own direct route
  const candidateDirect = await calculateRoute([
    { lat: candidateRequest.pickupLat, lng: candidateRequest.pickupLng },
    { lat: candidateRequest.destinationLat, lng: candidateRequest.destinationLng },
  ]);

  // Nearest-insertion heuristic respecting pickup before dropoff
  const newPickupStop = {
    lat: candidateRequest.pickupLat,
    lng: candidateRequest.pickupLng,
    type: 'pickup',
    label: `Pickup: ${candidateRequest.pickupAddress}`,
  };
  const newDropoffStop = {
    lat: candidateRequest.destinationLat,
    lng: candidateRequest.destinationLng,
    type: 'dropoff',
    label: `Dropoff: ${candidateRequest.destinationAddress}`,
  };

  // Insert pickup at closest point along current stops, and dropoff after pickup
  const baseStops = currentWaypoints.slice(1);
  let bestPickupIdx = baseStops.length;
  let minPickupDetour = Infinity;
  for (let i = 0; i <= baseStops.length; i++) {
    const prev = i === 0 ? currentWaypoints[0] : baseStops[i - 1];
    const dist = haversineKm(prev.lat, prev.lng, newPickupStop.lat, newPickupStop.lng);
    if (dist < minPickupDetour) {
      minPickupDetour = dist;
      bestPickupIdx = i;
    }
  }

  const withPickup = [
    ...baseStops.slice(0, bestPickupIdx),
    newPickupStop,
    ...baseStops.slice(bestPickupIdx),
  ];

  let bestDropIdx = withPickup.length;
  let minDropDetour = Infinity;
  for (let j = bestPickupIdx + 1; j <= withPickup.length; j++) {
    const prev = withPickup[j - 1];
    const dist = haversineKm(prev.lat, prev.lng, newDropoffStop.lat, newDropoffStop.lng);
    if (dist < minDropDetour) {
      minDropDetour = dist;
      bestDropIdx = j;
    }
  }

  const optimizedStops = [
    currentWaypoints[0],
    ...withPickup.slice(0, bestDropIdx),
    newDropoffStop,
    ...withPickup.slice(bestDropIdx),
  ];

  const newRoute = await calculateRoute(optimizedStops);

  const additionalDistanceKm = Math.max(
    0,
    Number((newRoute.distanceKm - originalRoute.distanceKm).toFixed(2))
  );
  const additionalDurationMin = Math.max(0, newRoute.durationMin - originalRoute.durationMin);

  // Compatibility threshold: same general direction (cosine >= 0.15) or small detour (<= 6 km)
  const compatible = cosineSim >= 0.15 || additionalDistanceKm <= 6;

  const fareCalc = await calculateSharedFare({
    vehicleType: candidateRequest.vehicleType,
    originalRouteDistanceKm: originalRoute.distanceKm,
    passengerDirectDistanceKm: candidateDirect.distanceKm,
    newTotalRouteDistanceKm: newRoute.distanceKm,
    seatsBooked: candidateRequest.seatsRequired,
    existingPassengersCount: activeBookings.length,
    remainingTimeMin: newRoute.durationMin,
  });

  const suggestionText =
    `${candidateRequest.passenger?.user?.fullName || 'Passenger'} is travelling in a ` +
    `${cosineSim >= 0.5 ? 'very similar' : 'compatible'} direction. ` +
    `Estimated additional distance: ${additionalDistanceKm} KM. ` +
    `Adding this passenger may increase the journey time by approximately ${additionalDurationMin} minutes.`;

  return {
    compatible,
    directionScore: Number(((cosineSim + 1) / 2).toFixed(2)),
    originalRouteDistanceKm: originalRoute.distanceKm,
    originalDurationMin: originalRoute.durationMin,
    newTotalDistanceKm: newRoute.distanceKm,
    newTotalDurationMin: newRoute.durationMin,
    additionalDistanceKm,
    additionalDurationMin,
    pickupOrder: bestPickupIdx + 1,
    dropoffOrder: bestDropIdx + 1,
    optimizedStops: optimizedStops.slice(1),
    fareBreakdown: fareCalc.breakdown,
    estimatedFare: fareCalc.finalFare,
    suggestionText,
  };
}

module.exports = {
  evaluateSharedCompatibility,
};
