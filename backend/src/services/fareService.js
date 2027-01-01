const prisma = require('../config/db');
const env = require('../config/env');

async function getPricingRule(vehicleType) {
  const type = vehicleType === 'AUTO' ? 'AUTO' : 'CAR';
  const rule = await prisma.pricingRule.findUnique({ where: { vehicleType: type } });
  if (rule) return rule;

  return {
    vehicleType: type,
    ratePerKm: type === 'AUTO' ? env.autoRatePerKm : env.carRatePerKm,
    baseFare: 0,
    sharedDiscountFactor: env.sharedDiscountFactor,
  };
}

/**
 * Solo ride fare: Estimated Fare = Route Distance * Vehicle Rate
 * Car: ₹80/km, Auto: ₹50/km
 */
async function calculateSoloFare({ vehicleType, distanceKm, seatsBooked = 1 }) {
  const rule = await getPricingRule(vehicleType);
  const rawFare = rule.baseFare + distanceKm * rule.ratePerKm;
  const finalFare = Math.round(rawFare);

  return {
    vehicleType: rule.vehicleType,
    ratePerKm: rule.ratePerKm,
    baseDistanceKm: distanceKm,
    additionalDistanceKm: 0,
    detourKm: 0,
    seatsBooked,
    baseFare: Math.round(rawFare),
    sharedDiscount: 0,
    finalFare,
    breakdown: {
      formula: `${distanceKm} km × ₹${rule.ratePerKm}/km`,
      originalRouteDistanceKm: distanceKm,
      additionalDistanceKm: 0,
      estimatedDetourKm: 0,
      individualPassengerFare: finalFare,
      seatsOccupied: seatsBooked,
    },
  };
}

/**
 * Shared ride fare calculation:
 * Fairly distributes shared journey costs rather than charging every passenger full solo fare.
 */
async function calculateSharedFare({
  vehicleType,
  originalRouteDistanceKm,
  passengerDirectDistanceKm,
  newTotalRouteDistanceKm,
  seatsBooked = 1,
  existingPassengersCount = 1,
  remainingTimeMin = 0,
}) {
  const rule = await getPricingRule(vehicleType);
  const additionalDistanceKm = Math.max(
    0,
    Number((newTotalRouteDistanceKm - originalRouteDistanceKm).toFixed(2))
  );
  const detourKm = additionalDistanceKm;

  // Base solo fare for the passenger's own route
  const passengerSoloFare = passengerDirectDistanceKm * rule.ratePerKm;

  // Shared ride fair split:
  // Overlapping portion gets shared discount (e.g. 20% off per co-traveller, capped fairly),
  // plus marginal detour cost if any.
  const coTravellerFactor = Math.max(0.65, rule.sharedDiscountFactor - (existingPassengersCount - 1) * 0.05);
  const discountedDirectFare = passengerSoloFare * coTravellerFactor;
  const detourCost = detourKm * rule.ratePerKm * 0.5;
  const seatMultiplier = seatsBooked > 1 ? 1 + (seatsBooked - 1) * 0.35 : 1;

  const finalFare = Math.max(
    Math.round(rule.ratePerKm * 1.0), // minimum 1 km fare
    Math.round((discountedDirectFare + detourCost) * seatMultiplier)
  );
  const sharedDiscount = Math.max(0, Math.round(passengerSoloFare * seatMultiplier - finalFare));

  return {
    vehicleType: rule.vehicleType,
    ratePerKm: rule.ratePerKm,
    baseDistanceKm: passengerDirectDistanceKm,
    additionalDistanceKm,
    detourKm,
    seatsBooked,
    baseFare: Math.round(passengerSoloFare * seatMultiplier),
    sharedDiscount,
    finalFare,
    breakdown: {
      originalRouteDistanceKm,
      passengerDirectDistanceKm,
      additionalDistanceKm,
      estimatedDetourKm: detourKm,
      individualPassengerFare: finalFare,
      sharedDiscountSavings: sharedDiscount,
      estimatedRemainingDistanceKm: newTotalRouteDistanceKm,
      estimatedRemainingJourneyTimeMin: remainingTimeMin,
      seatsOccupied: seatsBooked,
      pricingNote: 'Shared ride discount applied on overlapping corridor + proportional detour share',
    },
  };
}

module.exports = {
  getPricingRule,
  calculateSoloFare,
  calculateSharedFare,
};
