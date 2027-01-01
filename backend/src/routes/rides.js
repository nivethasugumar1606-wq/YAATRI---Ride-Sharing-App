const express = require('express');
const prisma = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { calculateRoute, haversineKm } = require('../services/routingService');
const { calculateSoloFare } = require('../services/fareService');
const { evaluateSharedCompatibility } = require('../services/aiRouteService');
const { createBookingOtp, verifyBookingOtp } = require('../services/otpService');
const { sendBookingConfirmationEmail } = require('../services/emailService');

const router = express.Router();

// GET /api/rides/incoming
router.get('/incoming', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const driver = await prisma.driver.findUnique({
      where: { userId: req.user.id },
      include: { vehicle: true },
    });
    if (!driver || !driver.vehicle) return res.status(404).json({ error: 'Driver or vehicle not found' });

    const activeSharedRide = await prisma.sharedRide.findFirst({
      where: { driverId: driver.id, status: 'ACTIVE' },
      include: {
        bookings: {
          where: { status: { notIn: ['COMPLETED', 'CANCELLED', 'REJECTED'] } },
        },
      },
    });

    const availableSeats = activeSharedRide
      ? activeSharedRide.availableSeats
      : driver.vehicle.availableSeats;

    const requests = await prisma.rideRequest.findMany({
      where: {
        status: 'REQUESTED',
        vehicleType: driver.vehicle.vehicleType,
        seatsRequired: { lte: availableSeats },
      },
      include: {
        passenger: {
          include: { user: { select: { fullName: true, phone: true, email: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const driverLoc = {
      lat: driver.currentLat || 12.9716,
      lng: driver.currentLng || 77.5946,
    };

    const enriched = await Promise.all(
      requests.map(async (r) => {
        const pickupDistanceKm = Number(
          (haversineKm(driverLoc.lat, driverLoc.lng, r.pickupLat, r.pickupLng) * 1.25).toFixed(2)
        );
        let sharedSuggestion = null;
        if (activeSharedRide && activeSharedRide.bookings.length > 0) {
          sharedSuggestion = await evaluateSharedCompatibility(activeSharedRide, driverLoc, r);
        }

        return {
          ...r,
          passengerName: r.passenger?.user?.fullName || 'Passenger',
          pickupDistanceKm,
          sharedSuggestion,
          effectiveFare: sharedSuggestion ? sharedSuggestion.estimatedFare : r.estimatedFare,
        };
      })
    );

    res.json({
      availableSeats,
      activeSharedRideId: activeSharedRide?.id || null,
      requests: enriched,
    });
  } catch (err) {
    console.error('[Rides] incoming error:', err);
    res.status(500).json({ error: 'Failed to load incoming ride requests' });
  }
});

// GET /api/rides/suggestions
router.get('/suggestions', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const driver = await prisma.driver.findUnique({
      where: { userId: req.user.id },
      include: { vehicle: true },
    });
    if (!driver || !driver.vehicle) return res.status(404).json({ error: 'Driver not found' });

    const activeSharedRide = await prisma.sharedRide.findFirst({
      where: { driverId: driver.id, status: 'ACTIVE' },
      include: {
        bookings: {
          where: { status: { notIn: ['COMPLETED', 'CANCELLED', 'REJECTED'] } },
          include: { passenger: { include: { user: true } } },
        },
      },
    });

    if (!activeSharedRide) {
      return res.json({ activeSharedRide: null, suggestions: [] });
    }

    const driverLoc = {
      lat: driver.currentLat || 12.9716,
      lng: driver.currentLng || 77.5946,
    };

    const candidates = await prisma.rideRequest.findMany({
      where: {
        status: 'REQUESTED',
        vehicleType: driver.vehicle.vehicleType,
        seatsRequired: { lte: activeSharedRide.availableSeats },
      },
      include: { passenger: { include: { user: true } } },
    });

    const suggestions = [];
    for (const c of candidates) {
      const evaluation = await evaluateSharedCompatibility(activeSharedRide, driverLoc, c);
      suggestions.push({
        rideRequest: c,
        passengerName: c.passenger?.user?.fullName || 'Passenger',
        ...evaluation,
      });
    }

    suggestions.sort((a, b) => Number(b.compatible) - Number(a.compatible) || a.additionalDistanceKm - b.additionalDistanceKm);

    res.json({ activeSharedRide, suggestions });
  } catch (err) {
    console.error('[Rides] suggestions error:', err);
    res.status(500).json({ error: 'Failed to generate smart route suggestions' });
  }
});

// POST /api/rides/:requestId/accept
router.post('/:requestId/accept', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const { requestId } = req.params;
    const driver = await prisma.driver.findUnique({
      where: { userId: req.user.id },
      include: { user: true, vehicle: true },
    });

    if (!driver || !driver.vehicle) {
      return res.status(404).json({ error: 'Driver or vehicle not found' });
    }
    if (driver.accountStatus !== 'ACTIVE') {
      return res.status(403).json({ error: 'Driver account is not verified/active' });
    }
    if (!driver.isOnline) {
      return res.status(400).json({ error: 'Please switch Online before accepting rides' });
    }

    const requestRecord = await prisma.rideRequest.findUnique({
      where: { id: requestId },
      include: { passenger: { include: { user: true } } },
    });
    if (!requestRecord) return res.status(404).json({ error: 'Ride request not found' });
    if (requestRecord.status !== 'REQUESTED') {
      return res.status(409).json({ error: 'This ride request has already been accepted or cancelled' });
    }

    const driverLoc = {
      lat: driver.currentLat || requestRecord.pickupLat,
      lng: driver.currentLng || requestRecord.pickupLng,
    };

    const existingActiveRide = await prisma.sharedRide.findFirst({
      where: { driverId: driver.id, status: 'ACTIVE' },
      include: {
        bookings: {
          where: { status: { notIn: ['COMPLETED', 'CANCELLED', 'REJECTED'] } },
        },
      },
    });

    let fareData;
    let pickupOrder = 1;
    let dropoffOrder = 1;
    let totalDistanceKm = requestRecord.estimatedDistanceKm;
    let estimatedDurationMin = requestRecord.estimatedDurationMin;

    if (existingActiveRide && existingActiveRide.bookings.length > 0) {
      const evalResult = await evaluateSharedCompatibility(existingActiveRide, driverLoc, requestRecord);
      if (!evalResult.compatible && !req.body?.forceAccept) {
        // Still allow if driver explicitly accepts, or calculate shared fare
      }
      pickupOrder = evalResult.pickupOrder;
      dropoffOrder = evalResult.dropoffOrder;
      totalDistanceKm = evalResult.newTotalDistanceKm;
      estimatedDurationMin = evalResult.newTotalDurationMin;
      fareData = {
        ratePerKm: driver.vehicle.vehicleType === 'AUTO' ? 50 : 80,
        baseDistanceKm: requestRecord.estimatedDistanceKm,
        additionalDistanceKm: evalResult.additionalDistanceKm,
        detourKm: evalResult.additionalDistanceKm,
        baseFare: requestRecord.estimatedFare,
        sharedDiscount: Math.max(0, requestRecord.estimatedFare - evalResult.estimatedFare),
        finalFare: evalResult.estimatedFare,
        breakdown: evalResult.fareBreakdown,
      };
    } else {
      fareData = await calculateSoloFare({
        vehicleType: driver.vehicle.vehicleType,
        distanceKm: requestRecord.estimatedDistanceKm,
        seatsBooked: requestRecord.seatsRequired,
      });
    }

    const bookingCode = requestRecord.trackingToken || `RC-${Math.floor(100000 + Math.random() * 900000)}`;

    // Atomic transaction to prevent duplicate booking or overbooking
    const txResult = await prisma.$transaction(async (tx) => {
      const freshReq = await tx.rideRequest.findUnique({ where: { id: requestId } });
      if (!freshReq || freshReq.status !== 'REQUESTED') {
        throw new Error('ALREADY_TAKEN');
      }

      let sharedRide = await tx.sharedRide.findFirst({
        where: { driverId: driver.id, status: 'ACTIVE' },
      });

      if (!sharedRide) {
        sharedRide = await tx.sharedRide.create({
          data: {
            driverId: driver.id,
            vehicleId: driver.vehicle.id,
            status: 'ACTIVE',
            totalCapacity: driver.vehicle.totalSeats,
            occupiedSeats: 0,
            availableSeats: driver.vehicle.totalSeats,
            totalDistanceKm,
            remainingDistanceKm: totalDistanceKm,
            estimatedDurationMin,
          },
        });
      }

      if (freshReq.seatsRequired > sharedRide.availableSeats) {
        throw new Error('INSUFFICIENT_SEATS');
      }

      const newOccupied = sharedRide.occupiedSeats + freshReq.seatsRequired;
      const newAvailable = sharedRide.totalCapacity - newOccupied;

      sharedRide = await tx.sharedRide.update({
        where: { id: sharedRide.id },
        data: {
          occupiedSeats: newOccupied,
          availableSeats: newAvailable,
          totalDistanceKm,
          remainingDistanceKm: totalDistanceKm,
          estimatedDurationMin,
        },
      });

      await tx.vehicle.update({
        where: { id: driver.vehicle.id },
        data: { availableSeats: newAvailable },
      });

      await tx.rideRequest.update({
        where: { id: requestId },
        data: { status: 'ACCEPTED', assignedDriverId: driver.id },
      });

      const booking = await tx.booking.create({
        data: {
          bookingCode,
          rideRequestId: requestId,
          sharedRideId: sharedRide.id,
          passengerId: freshReq.passengerId,
          driverId: driver.id,
          vehicleType: freshReq.vehicleType,
          seatsBooked: freshReq.seatsRequired,
          pickupAddress: freshReq.pickupAddress,
          pickupLat: freshReq.pickupLat,
          pickupLng: freshReq.pickupLng,
          destinationAddress: freshReq.destinationAddress,
          destinationLat: freshReq.destinationLat,
          destinationLng: freshReq.destinationLng,
          pickupOrder,
          dropoffOrder,
          baseDistanceKm: fareData.baseDistanceKm,
          additionalDistanceKm: fareData.additionalDistanceKm,
          detourKm: fareData.detourKm,
          estimatedFare: fareData.finalFare,
          finalFare: fareData.finalFare,
          status: 'ACCEPTED',
          acceptedAt: new Date(),
        },
      });

      await tx.ridePassenger.create({
        data: {
          sharedRideId: sharedRide.id,
          bookingId: booking.id,
          passengerId: freshReq.passengerId,
          seatsOccupied: freshReq.seatsRequired,
          pickupOrder,
          dropoffOrder,
          status: 'ACCEPTED',
        },
      });

      await tx.fareCalculation.create({
        data: {
          bookingId: booking.id,
          vehicleType: freshReq.vehicleType,
          ratePerKm: fareData.ratePerKm,
          baseDistanceKm: fareData.baseDistanceKm,
          additionalDistanceKm: fareData.additionalDistanceKm,
          detourKm: fareData.detourKm,
          seatsBooked: freshReq.seatsRequired,
          baseFare: fareData.baseFare,
          sharedDiscount: fareData.sharedDiscount,
          finalFare: fareData.finalFare,
          breakdownJson: JSON.stringify(fareData.breakdown),
        },
      });

      await tx.driver.update({
        where: { id: driver.id },
        data: { totalRides: { increment: 1 } },
      });

      await tx.notification.create({
        data: {
          userId: driver.userId,
          category: 'BOOKING_ACCEPTED',
          title: 'Booking Accepted',
          message: `Accepted ${requestRecord.passenger.user.fullName} (${bookingCode}) – ₹${fareData.finalFare}.`,
          metadataJson: JSON.stringify({ bookingId: booking.id, bookingCode }),
        },
      });

      await tx.notification.create({
        data: {
          userId: requestRecord.passenger.userId,
          category: 'BOOKING_ACCEPTED',
          title: 'Driver Assigned',
          message: `${driver.user.fullName} accepted your ${freshReq.vehicleType} ride (${bookingCode}).`,
          metadataJson: JSON.stringify({ bookingId: booking.id, bookingCode }),
        },
      });

      return { booking, sharedRide };
    });

    // Generate unique OTP & send confirmation email
    const passengerEmail = requestRecord.passenger.user.email;
    const { otp } = await createBookingOtp(txResult.booking.id, requestRecord.passengerId, passengerEmail);

    const emailResult = await sendBookingConfirmationEmail({
      toEmail: passengerEmail,
      passengerName: requestRecord.passenger.user.fullName,
      bookingCode,
      pickupAddress: requestRecord.pickupAddress,
      destinationAddress: requestRecord.destinationAddress,
      driverName: driver.user.fullName,
      driverPhone: driver.user.phone,
      vehicleType: driver.vehicle.vehicleType,
      vehicleModel: driver.vehicle.model,
      vehicleReg: driver.vehicle.registrationNumber,
      estimatedFare: fareData.finalFare,
      otp,
    });

    if (emailResult.sent) {
      await prisma.booking.update({
        where: { id: txResult.booking.id },
        data: { emailSentAt: new Date() },
      });
    }

    // Real-time Socket.IO notifications
    const io = req.app.get('io');
    if (io) {
      const driverPayload = {
        id: driver.id,
        name: driver.user.fullName,
        fullName: driver.user.fullName,
        phone: driver.user.phone,
        rating: driver.averageRating,
        vehicleType: driver.vehicle.vehicleType,
        vehicleModel: driver.vehicle.model,
        vehicleNumber: driver.vehicle.registrationNumber,
        currentLat: driver.currentLat,
        currentLng: driver.currentLng,
      };
      io.to(`passenger:${requestRecord.passengerId}`).emit('booking:accepted', {
        bookingId: txResult.booking.id,
        bookingCode,
        driver: driverPayload,
        vehicle: driver.vehicle,
        estimatedFare: fareData.finalFare,
        otpNotice: 'OTP sent to your registered email',
      });
      io.to(`ride:${bookingCode}`).emit('ride:update', {
        bookingId: txResult.booking.id,
        bookingCode,
        status: 'accepted',
        confirmedFare: fareData.finalFare,
        driver: driverPayload,
        availableSeats: txResult.sharedRide.availableSeats,
      });
      io.emit('ride:request_taken', { requestId });
    }

    res.status(201).json({
      booking: txResult.booking,
      sharedRide: txResult.sharedRide,
      emailStatus: emailResult,
    });
  } catch (err) {
    if (err.message === 'ALREADY_TAKEN') {
      return res.status(409).json({ error: 'Booking already accepted by another driver' });
    }
    if (err.message === 'INSUFFICIENT_SEATS') {
      return res.status(409).json({ error: 'Not enough available seats in vehicle' });
    }
    console.error('[Rides] accept error:', err);
    res.status(500).json({ error: 'Failed to accept ride request' });
  }
});

// POST /api/rides/:requestId/reject
router.post('/:requestId/reject', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const { requestId } = req.params;
    // Do not cancel globally so other eligible drivers can still accept it
    res.json({ ok: true, requestId, message: 'Ride request declined. Remains available for other drivers.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reject ride request' });
  }
});

// GET /api/rides/management
router.get('/management', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const driver = await prisma.driver.findUnique({ where: { userId: req.user.id } });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    const bookings = await prisma.booking.findMany({
      where: { driverId: driver.id },
      include: {
        passenger: { include: { user: { select: { fullName: true, phone: true, email: true } } } },
        fareCalculation: true,
        otpVerification: { select: { isVerified: true, verifiedAt: true, attempts: true, maxAttempts: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const activeSharedRide = await prisma.sharedRide.findFirst({
      where: { driverId: driver.id, status: 'ACTIVE' },
      include: {
        bookings: {
          where: { status: { notIn: ['COMPLETED', 'CANCELLED', 'REJECTED'] } },
          include: {
            passenger: { include: { user: { select: { fullName: true, phone: true, email: true } } } },
            otpVerification: { select: { isVerified: true } },
            fareCalculation: true,
          },
          orderBy: { pickupOrder: 'asc' },
        },
      },
    });

    res.json({ bookings, activeSharedRide });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load ride management data' });
  }
});

// POST /api/rides/booking/:bookingId/verify-otp
router.post('/booking/:bookingId/verify-otp', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { otp } = req.body;
    if (!otp) return res.status(400).json({ error: 'OTP is required' });

    const driver = await prisma.driver.findUnique({ where: { userId: req.user.id } });
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { passenger: { include: { user: true } } },
    });

    if (!booking || booking.driverId !== driver?.id) {
      return res.status(404).json({ error: 'Booking not found for this driver' });
    }

    const result = await verifyBookingOtp(bookingId, otp);
    if (!result.ok) {
      return res.status(400).json({ error: result.error, attemptsRemaining: result.attemptsRemaining });
    }

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: { status: 'OTP_VERIFIED', verifiedAt: new Date() },
    });

    await prisma.ridePassenger.updateMany({
      where: { bookingId },
      data: { status: 'OTP_VERIFIED' },
    });

    await prisma.notification.create({
      data: {
        userId: driver.userId,
        category: 'OTP_VERIFICATION',
        title: 'Passenger Verified',
        message: `${booking.passenger.user.fullName} (${booking.bookingCode}) OTP verified successfully.`,
      },
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`passenger:${booking.passengerId}`).emit('booking:status_changed', {
        bookingId,
        status: 'OTP_VERIFIED',
      });
    }

    res.json({ ok: true, booking: updated, message: 'Passenger Verified' });
  } catch (err) {
    res.status(500).json({ error: 'OTP verification failed' });
  }
});

// PATCH /api/rides/booking/:bookingId/status
router.patch('/booking/:bookingId/status', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { status } = req.body;

    const driver = await prisma.driver.findUnique({
      where: { userId: req.user.id },
      include: { vehicle: true },
    });
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        passenger: { include: { user: true } },
        otpVerification: true,
        sharedRide: true,
      },
    });

    if (!booking || booking.driverId !== driver?.id) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    // Enforce OTP verification before starting ride
    if (status === 'IN_PROGRESS' && !booking.otpVerification?.isVerified) {
      return res.status(400).json({
        error: 'Cannot start ride for an unverified passenger. Please verify OTP first.',
      });
    }

    const updateData = { status };
    if (status === 'PASSENGER_PICKED_UP') updateData.pickedUpAt = new Date();
    if (status === 'COMPLETED') updateData.completedAt = new Date();
    if (status === 'CANCELLED') updateData.cancelledAt = new Date();

    const updatedBooking = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({ where: { id: bookingId }, data: updateData });
      await tx.ridePassenger.updateMany({
        where: { bookingId },
        data: { status, ...(status === 'COMPLETED' ? { droppedAt: new Date() } : {}) },
      });

      if ((status === 'COMPLETED' || status === 'CANCELLED') && booking.sharedRideId) {
        const sr = await tx.sharedRide.findUnique({
          where: { id: booking.sharedRideId },
          include: { bookings: true },
        });
        if (sr) {
          const activeRemaining = sr.bookings.filter(
            (item) => item.id !== bookingId && !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(item.status)
          );
          const newOccupied = activeRemaining.reduce((sum, item) => sum + item.seatsBooked, 0);
          const newAvailable = sr.totalCapacity - newOccupied;

          await tx.sharedRide.update({
            where: { id: sr.id },
            data: {
              occupiedSeats: newOccupied,
              availableSeats: newAvailable,
              status: activeRemaining.length === 0 ? 'COMPLETED' : 'ACTIVE',
              ...(activeRemaining.length === 0 ? { completedAt: new Date() } : {}),
            },
          });

          await tx.vehicle.update({
            where: { id: driver.vehicle.id },
            data: { availableSeats: newAvailable },
          });
        }
      }

      if (status === 'COMPLETED') {
        await tx.driver.update({
          where: { id: driver.id },
          data: {
            completedRides: { increment: 1 },
            totalEarnings: { increment: booking.finalFare },
            totalDistanceKm: { increment: booking.baseDistanceKm },
          },
        });

        await tx.driverEarning.upsert({
          where: { bookingId: booking.id },
          update: {},
          create: {
            driverId: driver.id,
            bookingId: booking.id,
            amount: booking.finalFare,
            platformFee: 0,
            netEarning: booking.finalFare,
          },
        });

        await tx.rideHistory.upsert({
          where: { bookingId: booking.id },
          update: { status: 'COMPLETED', completedAt: new Date(), fare: booking.finalFare },
          create: {
            bookingId: booking.id,
            driverId: driver.id,
            passengerId: booking.passengerId,
            bookingCode: booking.bookingCode,
            passengerName: booking.passenger.user.fullName,
            vehicleType: booking.vehicleType,
            pickupAddress: booking.pickupAddress,
            destinationAddress: booking.destinationAddress,
            distanceKm: booking.baseDistanceKm,
            fare: booking.finalFare,
            status: 'COMPLETED',
            completedAt: new Date(),
          },
        });

        await tx.notification.create({
          data: {
            userId: driver.userId,
            category: 'RIDE_COMPLETED',
            title: 'Ride Completed',
            message: `Completed ride ${booking.bookingCode} with ${booking.passenger.user.fullName}. Earned ₹${booking.finalFare}.`,
          },
        });
      } else if (status === 'CANCELLED') {
        await tx.driver.update({
          where: { id: driver.id },
          data: { cancelledRides: { increment: 1 } },
        });
        await tx.rideHistory.upsert({
          where: { bookingId: booking.id },
          update: { status: 'CANCELLED' },
          create: {
            bookingId: booking.id,
            driverId: driver.id,
            passengerId: booking.passengerId,
            bookingCode: booking.bookingCode,
            passengerName: booking.passenger.user.fullName,
            vehicleType: booking.vehicleType,
            pickupAddress: booking.pickupAddress,
            destinationAddress: booking.destinationAddress,
            distanceKm: booking.baseDistanceKm,
            fare: 0,
            status: 'CANCELLED',
          },
        });
      }

      return b;
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`passenger:${booking.passengerId}`).emit('booking:status_changed', {
        bookingId,
        status,
      });
      io.to(`ride:${booking.bookingCode}`).emit('ride:update', {
        bookingId,
        bookingCode: booking.bookingCode,
        status: status.toLowerCase(),
      });
    }

    res.json({ booking: updatedBooking });
  } catch (err) {
    console.error('[Rides] status update error:', err);
    res.status(500).json({ error: 'Failed to update ride status' });
  }
});

// ============================================================================
// PASSENGER WEBSITE UNIFIED ENDPOINTS (Shared Backend & Database)
// ============================================================================

function mapVehicleModeToType(mode) {
  const m = String(mode || 'car').toLowerCase();
  return m === 'auto' ? 'AUTO' : 'CAR';
}

// POST /api/rides/quote
router.post('/quote', async (req, res) => {
  try {
    const { pickupCoords, destCoords, partySize = 1 } = req.body;
    const pLat = Number(pickupCoords?.lat || 11.0183);
    const pLng = Number(pickupCoords?.lng || 76.9685);
    const dLat = Number(destCoords?.lat || 11.03);
    const dLng = Number(destCoords?.lng || 77.0434);

    const route = await calculateRoute([
      { lat: pLat, lng: pLng },
      { lat: dLat, lng: dLng },
    ]);

    const autoFare = await calculateSoloFare({ vehicleType: 'AUTO', distanceKm: route.distanceKm, seatsBooked: partySize });
    const carFare = await calculateSoloFare({ vehicleType: 'CAR', distanceKm: route.distanceKm, seatsBooked: partySize });

    res.json({
      distanceKm: route.distanceKm,
      durationMin: route.durationMin,
      vehicleComparison: [
        { id: 'auto', vehicleType: 'AUTO', estimatedFare: autoFare.finalFare, ratePerKm: autoFare.ratePerKm },
        { id: 'car', vehicleType: 'CAR', estimatedFare: carFare.finalFare, ratePerKm: carFare.ratePerKm },
        { id: 'cab', vehicleType: 'CAR', estimatedFare: carFare.finalFare, ratePerKm: carFare.ratePerKm },
        { id: 'ev', vehicleType: 'CAR', estimatedFare: carFare.finalFare, ratePerKm: carFare.ratePerKm },
        { id: 'suv', vehicleType: 'CAR', estimatedFare: carFare.finalFare, ratePerKm: carFare.ratePerKm },
      ],
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to calculate quote' });
  }
});

// POST /api/rides/matches - Find compatible active shared rides for Passenger 2+
router.post('/matches', async (req, res) => {
  try {
    const { pickupArea, destArea, pickupCoords, destCoords, partySize = 1, vehicleMode = 'car' } = req.body;
    const vehicleType = mapVehicleModeToType(vehicleMode);

    const activeRides = await prisma.sharedRide.findMany({
      where: {
        status: 'ACTIVE',
        availableSeats: { gte: Number(partySize) || 1 },
        vehicle: { vehicleType },
      },
      include: {
        driver: { include: { user: { select: { fullName: true, phone: true } }, vehicle: true } },
        bookings: { where: { status: { notIn: ['COMPLETED', 'CANCELLED', 'REJECTED'] } } },
      },
    });

    const candidate = {
      vehicleType,
      pickupAddress: pickupArea || 'Pickup',
      pickupLat: Number(pickupCoords?.lat || 11.0183),
      pickupLng: Number(pickupCoords?.lng || 76.9685),
      destinationAddress: destArea || 'Destination',
      destinationLat: Number(destCoords?.lat || 11.03),
      destinationLng: Number(destCoords?.lng || 77.0434),
      seatsRequired: Number(partySize) || 1,
      passenger: { user: { fullName: 'Co-Rider' } },
    };

    const matches = [];
    for (const sr of activeRides) {
      const driverLoc = {
        lat: sr.driver.currentLat || candidate.pickupLat,
        lng: sr.driver.currentLng || candidate.pickupLng,
      };
      const evalRes = await evaluateSharedCompatibility(sr, driverLoc, candidate);
      if (evalRes.compatible) {
        matches.push({
          sharedRideId: sr.id,
          driverId: sr.driverId,
          driverName: sr.driver.user.fullName,
          vehicleType: sr.driver.vehicle.vehicleType,
          vehicleModel: sr.driver.vehicle.model,
          availableSeats: sr.availableSeats,
          additionalDistanceKm: evalRes.additionalDistanceKm,
          estimatedFare: evalRes.estimatedFare,
          directionScore: evalRes.directionScore,
          suggestionText: evalRes.suggestionText,
        });
      }
    }

    res.json({ matches });
  } catch (err) {
    res.status(500).json({ error: 'Failed to find shared ride matches' });
  }
});

// POST /api/rides/book - Passenger creates a solo or shared ride request
router.post('/book', authenticate, async (req, res) => {
  try {
    const {
      vehicleMode = 'car',
      partySize = 1,
      pickupArea,
      pickupCoords,
      destArea,
      destCoords,
      sharedRideId,
    } = req.body;

    let passengerProfile = await prisma.passengerProfile.findUnique({
      where: { userId: req.user.id },
      include: { user: true },
    });
    if (!passengerProfile) {
      passengerProfile = await prisma.passengerProfile.create({
        data: { userId: req.user.id },
        include: { user: true },
      });
    }

    const vehicleType = mapVehicleModeToType(vehicleMode);
    const pLat = Number(pickupCoords?.lat || 11.0183);
    const pLng = Number(pickupCoords?.lng || 76.9685);
    const dLat = Number(destCoords?.lat || 11.03);
    const dLng = Number(destCoords?.lng || 77.0434);
    const seatsRequired = Math.max(1, Number(partySize) || 1);

    const route = await calculateRoute([
      { lat: pLat, lng: pLng },
      { lat: dLat, lng: dLng },
    ]);

    let estimatedFare = (await calculateSoloFare({ vehicleType, distanceKm: route.distanceKm, seatsBooked: seatsRequired })).finalFare;
    let targetDriverId = null;

    if (sharedRideId) {
      const sr = await prisma.sharedRide.findUnique({
        where: { id: sharedRideId },
        include: {
          driver: true,
          bookings: { where: { status: { notIn: ['COMPLETED', 'CANCELLED', 'REJECTED'] } } },
        },
      });
      if (sr && sr.status === 'ACTIVE' && sr.availableSeats >= seatsRequired) {
        const evalRes = await evaluateSharedCompatibility(
          sr,
          { lat: sr.driver.currentLat || pLat, lng: sr.driver.currentLng || pLng },
          {
            vehicleType,
            pickupAddress: pickupArea || 'Pickup',
            pickupLat: pLat,
            pickupLng: pLng,
            destinationAddress: destArea || 'Destination',
            destinationLat: dLat,
            destinationLng: dLng,
            seatsRequired,
            passenger: { user: { fullName: passengerProfile.user.fullName } },
          }
        );
        estimatedFare = evalRes.estimatedFare;
        targetDriverId = sr.driverId;
      }
    }

    const trackingToken = `RC-${Math.floor(100000 + Math.random() * 900000)}`;

    const rideRequest = await prisma.rideRequest.create({
      data: {
        trackingToken,
        passengerId: passengerProfile.id,
        vehicleType,
        pickupAddress: pickupArea || 'Pickup Location',
        pickupLat: pLat,
        pickupLng: pLng,
        destinationAddress: destArea || 'Destination',
        destinationLat: dLat,
        destinationLng: dLng,
        seatsRequired,
        estimatedDistanceKm: route.distanceKm,
        estimatedDurationMin: route.durationMin,
        estimatedFare,
        status: 'REQUESTED',
      },
      include: {
        passenger: { include: { user: { select: { fullName: true, phone: true, email: true } } } },
      },
    });

    const io = req.app.get('io');
    if (io) {
      const payload = {
        ...rideRequest,
        passengerName: rideRequest.passenger.user.fullName,
      };
      if (targetDriverId) {
        io.to(`driver:${targetDriverId}`).emit('ride:new_request', payload);
      } else {
        io.to('online_drivers').emit('ride:new_request', payload);
      }
    }

    res.status(201).json({
      ride: {
        id: rideRequest.id,
        tracking_token: trackingToken,
        status: 'requested',
        estimated_fare: estimatedFare,
        distance_km: route.distanceKm,
      },
      booking: {
        id: rideRequest.id,
        booking_code: trackingToken,
        estimated_fare: estimatedFare,
        distance_km: route.distanceKm,
      },
      trackingUrl: `/track/${trackingToken}`,
    });
  } catch (err) {
    console.error('[Rides] /book error:', err);
    res.status(500).json({ error: err.message || 'Booking failed' });
  }
});

// GET /api/rides/track/:token
router.get('/track/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const booking = await prisma.booking.findUnique({
      where: { bookingCode: token },
      include: {
        driver: {
          include: {
            user: { select: { fullName: true, phone: true } },
            vehicle: true,
          },
        },
        sharedRide: true,
      },
    });

    if (booking) {
      return res.json({
        id: booking.id,
        bookingCode: booking.bookingCode,
        trackingToken: booking.bookingCode,
        status: booking.status.toLowerCase(),
        pickup: { area: booking.pickupAddress, lat: booking.pickupLat, lng: booking.pickupLng },
        dest: { area: booking.destinationAddress, lat: booking.destinationLat, lng: booking.destinationLng },
        distanceKm: booking.baseDistanceKm,
        durationMin: Math.max(5, Math.round(booking.baseDistanceKm * 2.2)),
        partySize: booking.seatsBooked,
        estimatedFare: booking.estimatedFare,
        confirmedFare: booking.finalFare,
        etaMinutes: booking.sharedRide?.estimatedDurationMin || 8,
        availableSeats: booking.sharedRide?.availableSeats ?? booking.driver?.vehicle?.availableSeats ?? 0,
        currentLocation: booking.driver?.currentLat
          ? { lat: booking.driver.currentLat, lng: booking.driver.currentLng }
          : null,
        driver: booking.driver
          ? {
              name: booking.driver.user.fullName,
              phone: booking.driver.user.phone,
              rating: booking.driver.averageRating,
              vehicleType: booking.driver.vehicle?.vehicleType,
              vehicleModel: booking.driver.vehicle?.model,
              vehicleNumber: booking.driver.vehicle?.registrationNumber,
            }
          : null,
      });
    }

    const request = await prisma.rideRequest.findUnique({ where: { trackingToken: token } });
    if (!request) return res.status(404).json({ error: 'Ride not found' });

    res.json({
      id: request.id,
      bookingCode: request.trackingToken,
      trackingToken: request.trackingToken,
      status: request.status.toLowerCase(),
      pickup: { area: request.pickupAddress, lat: request.pickupLat, lng: request.pickupLng },
      dest: { area: request.destinationAddress, lat: request.destinationLat, lng: request.destinationLng },
      distanceKm: request.estimatedDistanceKm,
      durationMin: request.estimatedDurationMin,
      partySize: request.seatsRequired,
      estimatedFare: request.estimatedFare,
      confirmedFare: null,
      etaMinutes: request.estimatedDurationMin,
      currentLocation: null,
      driver: null,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load tracking info' });
  }
});

// POST /api/rides/:token/cancel
router.post('/:token/cancel', authenticate, async (req, res) => {
  try {
    const { token } = req.params;
    const { reason } = req.body;

    const booking = await prisma.booking.findUnique({
      where: { bookingCode: token },
      include: { passenger: { include: { user: true } } },
    });

    if (booking) {
      await prisma.$transaction(async (tx) => {
        await tx.booking.update({
          where: { id: booking.id },
          data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason || 'Cancelled by passenger' },
        });
        await tx.ridePassenger.updateMany({ where: { bookingId: booking.id }, data: { status: 'CANCELLED' } });

        if (booking.sharedRideId && booking.driverId) {
          const sr = await tx.sharedRide.findUnique({
            where: { id: booking.sharedRideId },
            include: { bookings: true },
          });
          if (sr) {
            const activeRemaining = sr.bookings.filter(
              (b) => b.id !== booking.id && !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status)
            );
            const newOccupied = activeRemaining.reduce((s, b) => s + b.seatsBooked, 0);
            const newAvailable = sr.totalCapacity - newOccupied;
            await tx.sharedRide.update({
              where: { id: sr.id },
              data: {
                occupiedSeats: newOccupied,
                availableSeats: newAvailable,
                status: activeRemaining.length === 0 ? 'CANCELLED' : 'ACTIVE',
              },
            });
            await tx.vehicle.update({
              where: { driverId: booking.driverId },
              data: { availableSeats: newAvailable },
            });
          }
        }
      });

      const io = req.app.get('io');
      if (io && booking.driverId) {
        io.to(`driver:${booking.driverId}`).emit('booking:passenger_cancelled', { bookingId: booking.id });
        io.to(`ride:${token}`).emit('ride:update', { status: 'cancelled' });
      }
      return res.json({ ok: true });
    }

    await prisma.rideRequest.updateMany({
      where: { trackingToken: token, status: 'REQUESTED' },
      data: { status: 'CANCELLED' },
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel ride' });
  }
});

// GET /api/rides/my-trips
router.get('/my-trips', authenticate, async (req, res) => {
  try {
    const profile = await prisma.passengerProfile.findUnique({ where: { userId: req.user.id } });
    if (!profile) return res.json({ trips: [] });
    const bookings = await prisma.booking.findMany({
      where: { passengerId: profile.id },
      orderBy: { createdAt: 'desc' },
      include: { driver: { include: { user: { select: { fullName: true } }, vehicle: true } } },
    });
    res.json({ trips: bookings });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load trips' });
  }
});

// POST /api/rides/payments/razorpay-order
router.post('/payments/razorpay-order', (req, res) => {
  res.json({
    mode: 'demo',
    orderId: `order_demo_${Date.now()}`,
    amount: Number(req.body.amount || 0),
    notice: 'Demo payment order created',
  });
});

// POST /api/rides/verify-otp
router.post('/verify-otp', async (req, res) => {
  try {
    const { bookingCode, otp } = req.body;
    const booking = await prisma.booking.findUnique({ where: { bookingCode } });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    const result = await verifyBookingOtp(booking.id, otp);
    if (!result.ok) return res.status(400).json({ error: result.error });
    await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'OTP_VERIFIED', verifiedAt: new Date() },
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'OTP verification failed' });
  }
});

module.exports = router;
