import { VEHICLE_CATALOG, buildRouteAlternatives } from './locations.js';

export function getDemandMultiplier(hour = new Date().getHours()) {
  if ((hour >= 8 && hour <= 10) || (hour >= 17 && hour <= 20)) {
    return { factor: 1.18, label: 'Peak Commute' };
  }
  if (hour >= 22 || hour <= 5) {
    return { factor: 1.22, label: 'Late Night' };
  }
  return { factor: 1.0, label: 'Normal Demand' };
}

export function getWeatherSurcharge(weatherCode = 0, vehicleType = 'car') {
  const isRainy = [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(Number(weatherCode));
  if (!isRainy) return { amount: 0, label: null, note: null };
  if (vehicleType === 'bike') {
    return {
      amount: 0,
      label: 'Rain Advisory',
      note: 'Rain expected. We recommend upgrading to a covered Auto, Car, or EV instead of a Bike.',
    };
  }
  return {
    amount: 15,
    label: 'Weather Safety Adjustment',
    note: 'Covered vehicle demand slightly increases during rain.',
  };
}

export function calculateFareQuote({
  pickup,
  dest,
  vehicleType = 'auto',
  partySize = 1,
  routeOption = 'fastest',
  isShared = false,
  sharedPassengers = 0,
  weatherCode = 0,
  rewardPointsToRedeem = 0,
  customCapacity = null,
}) {
  const spec = VEHICLE_CATALOG[vehicleType] || VEHICLE_CATALOG.auto;
  const effectiveCap = customCapacity ? Number(customCapacity) : spec.capacity;
  const routes = buildRouteAlternatives(pickup, dest);
  const selectedRoute = routes[routeOption] || routes.fastest;

  const distanceKm = selectedRoute.distanceKm;
  const durationMin = selectedRoute.durationMin;

  const demand = getDemandMultiplier();
  const weatherInfo = getWeatherSurcharge(weatherCode, vehicleType);

  const baseFare = spec.baseFare;
  const distanceCharge = Number((distanceKm * spec.perKm).toFixed(2));
  const timeCharge = Number((durationMin * spec.perMin).toFixed(2));
  const demandSurcharge = Number(((baseFare + distanceCharge) * (demand.factor - 1)).toFixed(2));
  const additionalCharges = Number((timeCharge + demandSurcharge + weatherInfo.amount).toFixed(2));

  const soloTotal = Math.round(baseFare + distanceCharge + additionalCharges);
  const discountRate = isShared ? (sharedPassengers >= 2 ? 0.34 : 0.24) : 0;
  const sharedDiscount = Math.round(soloTotal * discountRate);
  const rewardDiscount = Math.min(Math.floor(Math.max(0, rewardPointsToRedeem) / 10), Math.round((soloTotal - sharedDiscount) * 0.4));
  const totalEstimatedFare = Math.max(25, soloTotal - sharedDiscount - rewardDiscount);
  const perPersonEstimate = Math.round(totalEstimatedFare / Math.max(1, Number(partySize)));

  // Comparison across all vehicles
  const vehicleComparison = Object.values(VEHICLE_CATALOG).map((v) => {
    const vDist = Number((distanceKm * v.perKm).toFixed(2));
    const vTime = Number((durationMin * v.perMin).toFixed(2));
    const vDemand = Number(((v.baseFare + vDist) * (demand.factor - 1)).toFixed(2));
    const vWeather = getWeatherSurcharge(weatherCode, v.id).amount;
    const vSolo = Math.round(v.baseFare + vDist + vTime + vDemand + vWeather);
    const vShared = Math.round(vSolo * 0.72);
    return {
      id: v.id,
      name: v.name,
      capacity: v.capacity,
      fitsParty: v.capacity >= Number(partySize),
      estimatedFare: vSolo,
      sharedFare: vShared,
      durationMin,
      etaMin: v.etaBase + (demand.factor > 1.1 ? 2 : 0),
      comfort: v.comfort,
      ecoScore: v.ecoScore,
      ecoRating: v.ecoRating,
      image: v.image,
    };
  });

  const potentialSharedSaving = Math.round(soloTotal * 0.34);

  return {
    estimateLabel: 'Estimated Fare (Final confirmed on invoice)',
    vehicleType: spec.id,
    vehicleName: spec.name,
    capacity: effectiveCap,
    partySize: Number(partySize),
    distanceKm,
    durationMin,
    routeOption: selectedRoute.id,
    routes,
    demand,
    weatherAdvisory: weatherInfo.note,
    breakdown: {
      baseFare,
      distanceCharge,
      timeCharge,
      demandSurcharge,
      weatherSurcharge: weatherInfo.amount,
      additionalCharges,
      sharedDiscount,
      rewardDiscount,
      soloTotal,
      totalEstimatedFare,
      perPersonEstimate,
    },
    smartInsight:
      spec.id === 'auto'
        ? 'AUTO (₹30 base + ₹13/km) is the best value for up to 3 passengers across city routes.'
        : spec.id === 'car'
        ? 'CAR (₹50 base + ₹17/km) gives AC comfort for up to 4 passengers.'
        : 'SUV (₹85 base + ₹24/km) comfortably seats up to 6 passengers with extra luggage space.',
    vehicleComparison,
  };
}
