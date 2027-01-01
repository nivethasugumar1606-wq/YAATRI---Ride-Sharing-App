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

    const bookingCode = `RC-${Math.floor(100000 + Math.random() * 900000)}`;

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
      io.to(`passenger:${requestRecord.passengerId}`).emit('booking:accepted', {
        bookingId: txResult.booking.id,
        bookingCode,
        driver: {
          id: driver.id,
          fullName: driver.user.fullName,
          phone: driver.user.phone,
          rating: driver.averageRating,
          currentLat: driver.currentLat,
          currentLng: driver.currentLng,
        },
        vehicle: driver.vehicle,
        estimatedFare: fareData.finalFare,
        otpNotice: 'OTP sent to your registered email',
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
    }

    res.json({ booking: updatedBooking });
  } catch (err) {
    console.error('[Rides] status update error:', err);
    res.status(500).json({ error: 'Failed to update ride status' });
  }
});

module.exports = router;
