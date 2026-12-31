import { Router } from 'express';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { isValidCoord, isValidIndianPhone, makeBookingCode, sanitizeText } from '../middleware/validate.js';
import { VEHICLE_CATALOG, COIMBATORE_LOCATIONS } from '../services/locations.js';
import { calculateFareQuote } from '../services/fareEngine.js';
import { findCompatibleCoRiders } from '../services/matcher.js';
import { getCoimbatoreWeather } from '../services/weather.js';
import {
  getAvailableVehiclesAndDrivers,
  createBookingAndRide,
  getUserTrips,
  getRideByTrackingToken,
  updateRideStatus,
  createSafetyIncident,
  createNotification,
  saveReview,
  getScheduledRides,
  createScheduledRide,
  updateScheduledRide,
} from '../db/repo.js';
import { env } from '../config/env.js';

const router = Router();

function resolveCoords(areaName, coordsObj) {
  if (coordsObj && isValidCoord(coordsObj.lat, coordsObj.lng)) {
    return { lat: Number(coordsObj.lat), lng: Number(coordsObj.lng) };
  }
  const found = COIMBATORE_LOCATIONS.find((l) => l.name.toLowerCase() === String(areaName || '').toLowerCase());
  return found ? { lat: found.lat, lng: found.lng } : { lat: 11.0183, lng: 76.9685 };
}

// Public available rides & fleet summary
router.get('/available', async (_req, res) => {
  try {
    const fleet = await getAvailableVehiclesAndDrivers();
    const vehicles = Object.values(VEHICLE_CATALOG).map((spec) => {
      const units = fleet.filter((f) => f.vehicle_type === spec.id && f.is_available && f.is_online);
      return {
        ...spec,
        availableCount: units.length,
        status: units.length > 0 ? 'Available' : 'High Demand',
        nearestArea: units[0]?.current_area || 'Coimbatore Central',
      };
    });

    // Suggested popular live corridor templates around Coimbatore
    const popularRides = [
      { id: 'pop-1', title: 'Gandhipuram → Airport', pickup: 'Gandhipuram', dest: 'Airport', vehicleType: 'ev', seatsOpen: 2, etaMin: 4, tag: 'Popular Express' },
      { id: 'pop-2', title: 'RS Puram → Saravanampatti', pickup: 'RS Puram', dest: 'Saravanampatti', vehicleType: 'car', seatsOpen: 3, etaMin: 5, tag: 'IT Corridor' },
      { id: 'pop-3', title: 'Peelamedu → Town Hall', pickup: 'Peelamedu', dest: 'Town Hall', vehicleType: 'auto', seatsOpen: 2, etaMin: 3, tag: 'City Saver' },
      { id: 'pop-4', title: 'Railway Station → Race Course', pickup: 'Coimbatore Railway Station', dest: 'Race Course', vehicleType: 'taxi', seatsOpen: 3, etaMin: 3, tag: 'Quick Pickup' },
    ];

    res.json({ vehicles, popularRides });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fare quote + route options
router.post('/quote', optionalAuth, async (req, res) => {
  try {
    const pickupArea = sanitizeText(req.body.pickupArea || 'Gandhipuram', 160);
    const destArea = sanitizeText(req.body.destArea || 'Airport', 160);
    const pickup = resolveCoords(pickupArea, req.body.pickupCoords);
    const dest = resolveCoords(destArea, req.body.destCoords);
    const vehicleType = VEHICLE_CATALOG[req.body.vehicleType] ? req.body.vehicleType : 'auto';
    const partySize = Math.max(1, Math.min(12, Number(req.body.partySize || 1)));
    const routeOption = ['fastest', 'shortest', 'budget'].includes(req.body.routeOption) ? req.body.routeOption : 'fastest';
    const isShared = Boolean(req.body.isShared);
    const weather = await getCoimbatoreWeather();

    const quote = calculateFareQuote({
      pickup,
      dest,
      vehicleType,
      partySize,
      routeOption,
      isShared,
      sharedPassengers: Number(req.body.sharedPassengers || (isShared ? 1 : 0)),
      weatherCode: weather.weatherCode,
      rewardPointsToRedeem: Number(req.body.rewardPointsToRedeem || 0),
      customCapacity: req.body.customCapacity ? Number(req.body.customCapacity) : null,
    });

    res.json({ pickupArea, pickup, destArea, dest, weather, ...quote });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Co-rider smart route compatibility matching
router.post('/matches', optionalAuth, async (req, res) => {
  try {
    const pickupArea = sanitizeText(req.body.pickupArea || 'Gandhipuram', 160);
    const destArea = sanitizeText(req.body.destArea || 'Airport', 160);
    const pickup = resolveCoords(pickupArea, req.body.pickupCoords);
    const dest = resolveCoords(destArea, req.body.destCoords);
    const vehicleType = VEHICLE_CATALOG[req.body.vehicleType] ? req.body.vehicleType : 'car';
    const spec = VEHICLE_CATALOG[vehicleType];
    const partySize = Math.max(1, Number(req.body.partySize || 1));
    const maxCapacity = req.body.customCapacity ? Number(req.body.customCapacity) : spec.capacity;

    const result = findCompatibleCoRiders({ pickup, dest, vehicleType, partySize, maxCapacity });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create persistent booking
router.post('/book', requireAuth, async (req, res) => {
  try {
    const vehicleType = VEHICLE_CATALOG[req.body.vehicleMode || req.body.vehicleType]
      ? (req.body.vehicleMode || req.body.vehicleType)
      : 'auto';
    const spec = VEHICLE_CATALOG[vehicleType];
    const customCap = req.body.customCapacity ? Number(req.body.customCapacity) : spec.capacity;
    const partySize = Math.max(1, Math.min(12, Number(req.body.partySize || 1)));

    if (partySize > customCap) {
      const rec = Object.values(VEHICLE_CATALOG).find((v) => v.capacity >= partySize) || VEHICLE_CATALOG.van;
      return res.status(400).json({
        error: `Your group needs ${partySize} seats. ${spec.name} holds ${customCap}. Please upgrade to ${rec.name}.`,
      });
    }

    const bookingFor = req.body.bookingFor === 'other' ? 'other' : 'self';
    const passengerName =
      bookingFor === 'other'
        ? sanitizeText(req.body.passengerName, 120)
        : sanitizeText(req.user.name, 120);
    const passengerPhone =
      bookingFor === 'other'
        ? sanitizeText(req.body.passengerPhone, 15)
        : sanitizeText(req.body.passengerPhone || '9840123456', 15);
    const passengerEmail = sanitizeText(req.body.passengerEmail || '', 160);

    if (bookingFor === 'other') {
      if (!passengerName) return res.status(400).json({ error: 'Please enter the passenger name.' });
      if (!isValidIndianPhone(passengerPhone)) {
        return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number for the passenger.' });
      }
    }

    const pickupArea = sanitizeText(req.body.pickupArea, 160);
    const destArea = sanitizeText(req.body.destArea, 160);
    if (!pickupArea || !destArea) return res.status(400).json({ error: 'Pickup and destination are required.' });
    if (pickupArea.toLowerCase() === destArea.toLowerCase()) {
      return res.status(400).json({ error: 'Pickup and destination cannot be the same location.' });
    }

    const pickup = resolveCoords(pickupArea, req.body.pickupCoords);
    const dest = resolveCoords(destArea, req.body.destCoords);
    const routeOption = ['fastest', 'shortest', 'budget'].includes(req.body.routeOption) ? req.body.routeOption : 'fastest';
    const isShared = Boolean(req.body.isShared);
    const weather = await getCoimbatoreWeather();

    const quote = calculateFareQuote({
      pickup,
      dest,
      vehicleType,
      partySize,
      routeOption,
      isShared,
      sharedPassengers: isShared ? 1 : 0,
      weatherCode: weather.weatherCode,
      customCapacity: customCap,
    });

    const bookingCode = makeBookingCode();
    const { booking, ride, driver } = await createBookingAndRide({
      bookingCode,
      userId: req.user.id,
      vehicleType,
      partySize,
      withFriends: Boolean(req.body.withFriends || partySize > 1),
      bookingFor,
      passengerName,
      passengerPhone,
      passengerEmail,
      pickupArea,
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      destArea,
      destLat: dest.lat,
      destLng: dest.lng,
      routeOption,
      isShared,
      distanceKm: quote.distanceKm,
      durationMin: quote.durationMin,
      baseFare: quote.breakdown.baseFare,
      distanceCharge: quote.breakdown.distanceCharge,
      additionalCharges: quote.breakdown.additionalCharges,
      sharedDiscount: quote.breakdown.sharedDiscount,
      rewardDiscount: quote.breakdown.rewardDiscount,
      totalEstimatedFare: quote.breakdown.totalEstimatedFare,
      shareLocationConsent: req.body.shareLocationConsent !== false,
    });

    const notif = await createNotification(
      req.user.id,
      driver ? 'driver' : 'booking',
      driver ? `Driver Assigned (${booking.booking_code})` : `Booking Confirmed (${booking.booking_code})`,
      driver
        ? `${driver.driver_name} (${driver.model_name}, ${driver.plate_number}) is assigned to your ${pickupArea} → ${destArea} ride.`
        : `We received your booking from ${pickupArea} to ${destArea} and are matching the nearest driver.`,
      { trackingToken: ride.tracking_token, bookingCode: booking.booking_code }
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${req.user.id}`).emit('notification:new', notif);
      io.emit('driver:new_request', { rideId: ride.id, bookingCode: booking.booking_code, pickupArea, destArea, partySize });
    }

    res.status(201).json({
      booking,
      ride,
      driver: driver
        ? {
            name: driver.driver_name,
            rating: driver.rating,
            trips: driver.total_trips,
            modelName: driver.model_name,
            plateNumber: driver.plate_number,
            ecoRating: driver.eco_rating,
            verificationStatus: driver.verification_status,
            currentArea: driver.current_area,
          }
        : null,
      trackingUrl: `${env.publicTrackingBaseUrl}/${ride.tracking_token}`,
      fare: quote.breakdown,
      paymentMode: env.paymentMode,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// My trips
router.get('/my-trips', requireAuth, async (req, res) => {
  res.json({ trips: await getUserTrips(req.user.id) });
});

// Schedule rides CRUD
router.get('/scheduled', requireAuth, async (req, res) => {
  res.json({ scheduled: await getScheduledRides(req.user.id) });
});

router.post('/scheduled', requireAuth, async (req, res) => {
  try {
    const pickupArea = sanitizeText(req.body.pickupArea, 160);
    const destArea = sanitizeText(req.body.destArea, 160);
    const vehicleType = VEHICLE_CATALOG[req.body.vehicleType] ? req.body.vehicleType : 'auto';
    const partySize = Math.max(1, Number(req.body.partySize || 1));
    const scheduledFor = new Date(req.body.scheduledFor);
    if (Number.isNaN(scheduledFor.getTime()) || scheduledFor.getTime() < Date.now() - 60000) {
      return res.status(400).json({ error: 'Please select a valid future date and time.' });
    }
    const pickup = resolveCoords(pickupArea, req.body.pickupCoords);
    const dest = resolveCoords(destArea, req.body.destCoords);
    const row = await createScheduledRide({
      userId: req.user.id,
      pickupArea,
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      destArea,
      destLat: dest.lat,
      destLng: dest.lng,
      vehicleType,
      partySize,
      scheduledFor: scheduledFor.toISOString(),
    });
    await createNotification(req.user.id, 'schedule', 'Ride Scheduled', `Scheduled ${vehicleType.toUpperCase()} from ${pickupArea} to ${destArea}.`);
    res.status(201).json({ scheduled: row });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/scheduled/:id', requireAuth, async (req, res) => {
  if (req.body.scheduledFor) {
    const dt = new Date(req.body.scheduledFor);
    if (Number.isNaN(dt.getTime()) || dt.getTime() < Date.now() - 60000) {
      return res.status(400).json({ error: 'Scheduled time cannot be in the past.' });
    }
  }
  const updated = await updateScheduledRide(req.user.id, req.params.id, {
    scheduledFor: req.body.scheduledFor,
    vehicleType: VEHICLE_CATALOG[req.body.vehicleType] ? req.body.vehicleType : undefined,
    partySize: req.body.partySize ? Number(req.body.partySize) : undefined,
    status: ['scheduled', 'cancelled'].includes(req.body.status) ? req.body.status : undefined,
  });
  if (!updated) return res.status(404).json({ error: 'Scheduled ride not found.' });
  res.json({ scheduled: updated });
});

// Secure tracking lookup (token-gated; only shares authorised details)
router.get('/track/:token', optionalAuth, async (req, res) => {
  try {
    const ride = await getRideByTrackingToken(req.params.token);
    if (!ride) return res.status(404).json({ error: 'Tracking link invalid or expired.' });

    const isOwner = req.user && (req.user.id === ride.booking_user_id || req.user.role === 'admin' || req.user.role === 'driver');
    if (!ride.share_location_consent && !isOwner) {
      return res.status(403).json({ error: 'Live location sharing is disabled by the passenger for this ride.' });
    }

    res.json({
      rideId: ride.id,
      bookingCode: ride.booking_code,
      trackingToken: ride.tracking_token,
      status: ride.status,
      vehicleType: ride.vehicle_type,
      partySize: ride.party_size,
      isShared: ride.is_shared,
      routeOption: ride.route_option,
      pickup: { area: ride.pickup_area, lat: Number(ride.pickup_lat), lng: Number(ride.pickup_lng) },
      dest: { area: ride.dest_area, lat: Number(ride.dest_lat), lng: Number(ride.dest_lng) },
      currentLocation: { lat: Number(ride.current_lat || ride.pickup_lat), lng: Number(ride.current_lng || ride.pickup_lng) },
      etaMinutes: ride.eta_minutes,
      distanceKm: Number(ride.distance_km),
      durationMin: ride.duration_min,
      estimatedFare: Number(ride.total_estimated_fare),
      confirmedFare: ride.confirmed_fare ? Number(ride.confirmed_fare) : null,
      shareLocationConsent: ride.share_location_consent,
      driver: ride.driver_name
        ? {
            name: ride.driver_name,
            phone: isOwner ? ride.driver_phone : 'Hidden for privacy',
            rating: Number(ride.driver_rating || 4.8),
            trips: ride.driver_trips,
            verificationStatus: ride.verification_status,
            modelName: ride.vehicle_model,
            plateNumber: ride.plate_number,
            ecoRating: ride.eco_rating,
          }
        : null,
      passenger: isOwner
        ? { name: ride.passenger_name, phone: ride.passenger_phone, bookingFor: ride.booking_for }
        : { name: 'Verified Passenger' },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cancel ride
router.post('/:token/cancel', requireAuth, async (req, res) => {
  const ride = await getRideByTrackingToken(req.params.token);
  if (!ride) return res.status(404).json({ error: 'Ride not found.' });
  if (ride.booking_user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Not authorised to cancel this ride.' });
  }
  const reason = sanitizeText(req.body.reason || 'Changed travel plans', 240);
  const updated = await updateRideStatus(ride.id, 'cancelled', { reason });
  const notif = await createNotification(req.user.id, 'booking', `Ride Cancelled (${ride.booking_code})`, `Reason: ${reason}. Demo payment refund recorded (no real charge).`);
  const io = req.app.get('io');
  if (io) {
    io.to(`ride:${ride.tracking_token}`).emit('ride:update', { status: 'cancelled', reason });
    io.to(`user:${req.user.id}`).emit('notification:new', notif);
  }
  res.json({ ok: true, ride: updated, refundStatus: 'Demo refund processed (no real charge)' });
});

// Rate & review completed ride
router.post('/:token/review', requireAuth, async (req, res) => {
  const ride = await getRideByTrackingToken(req.params.token);
  if (!ride) return res.status(404).json({ error: 'Ride not found.' });
  const rating = Math.max(1, Math.min(5, Number(req.body.rating || 5)));
  const safetyRating = Math.max(1, Math.min(5, Number(req.body.safetyRating || 5)));
  const rev = await saveReview({
    rideId: ride.id,
    userId: req.user.id,
    driverId: ride.driver_id,
    rating,
    safetyRating,
    behaviorTag: sanitizeText(req.body.behaviorTag || 'Polite & Safe', 60),
    comment: sanitizeText(req.body.comment || '', 500),
    issueReport: req.body.issueReport ? sanitizeText(req.body.issueReport, 500) : null,
  });
  if (req.body.issueReport) {
    await createSafetyIncident({
      userId: req.user.id,
      rideId: ride.id,
      incidentType: 'passenger_report',
      notes: sanitizeText(req.body.issueReport, 500),
      status: 'active',
    });
  }
  res.json({ review: rev });
});

// SOS Incident Logging (never claims SMS/police delivery)
router.post('/sos', optionalAuth, async (req, res) => {
  try {
    const lat = isValidCoord(req.body.lat, req.body.lng) ? Number(req.body.lat) : 11.0168;
    const lng = isValidCoord(req.body.lat, req.body.lng) ? Number(req.body.lng) : 76.9558;
    const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
    const messagePrepared = `Emergency! I need assistance. My current location: ${mapsUrl}. Please contact me immediately.`;
    const incident = await createSafetyIncident({
      userId: req.user?.id || null,
      rideId: req.body.rideId || null,
      incidentType: req.body.type === 'driver_sos' ? 'driver_sos' : req.body.type === 'sos_cancelled' ? 'sos_cancelled' : 'sos_triggered',
      lat,
      lng,
      mapsUrl,
      messagePrepared,
      status: req.body.type === 'sos_cancelled' ? 'cancelled' : 'active',
      notes: sanitizeText(req.body.notes || 'User activated SOS alert sheet.', 300),
    });

    if (req.user) {
      await createNotification(req.user.id, 'safety', incident.status === 'cancelled' ? 'SOS Mode Cancelled' : 'SOS Alert Mode Active', incident.status === 'cancelled' ? 'SOS mode was cancelled by you.' : 'Emergency message & Google Maps link prepared for manual sharing.');
    }

    const io = req.app.get('io');
    if (io) io.emit('admin:safety_alert', incident);

    res.status(201).json({
      incident,
      mapsUrl,
      messagePrepared,
      deliveryDisclaimer: 'Browser share sheet and SMS links require manual user confirmation. Automatic police dispatch is not connected.',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
