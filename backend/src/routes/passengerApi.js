const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const { calculateRoute } = require('../services/routingService');
const { calculateSoloFare } = require('../services/fareService');

const router = express.Router();

// GET /api/passenger/drivers/online - Passenger Website fetches online verified drivers
router.get('/drivers/online', async (req, res) => {
  try {
    const { vehicleType } = req.query;
    const drivers = await prisma.driver.findMany({
      where: {
        isOnline: true,
        accountStatus: 'ACTIVE',
        ...(vehicleType ? { vehicle: { vehicleType } } : {}),
      },
      include: {
        user: { select: { fullName: true, profilePhoto: true } },
        vehicle: true,
      },
    });
    res.json({ drivers });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch online drivers' });
  }
});

// POST /api/passenger/requests - Passenger Website creates a ride request
router.post('/requests', async (req, res) => {
  try {
    const {
      passengerId,
      passengerName,
      passengerEmail,
      passengerPhone,
      vehicleType = 'CAR',
      pickupAddress,
      pickupLat,
      pickupLng,
      destinationAddress,
      destinationLat,
      destinationLng,
      seatsRequired = 1,
      requestedPickupTime,
    } = req.body;

    if (!pickupAddress || !destinationAddress || typeof pickupLat !== 'number' || typeof destinationLat !== 'number') {
      return res.status(400).json({ error: 'Valid pickup and destination addresses & coordinates are required' });
    }

    // Resolve or create passenger profile for seamless Passenger Website integration
    let passengerProfile = null;
    if (passengerId) {
      passengerProfile = await prisma.passengerProfile.findUnique({
        where: { id: passengerId },
        include: { user: true },
      });
    }
    if (!passengerProfile && passengerEmail) {
      const existingUser = await prisma.user.findUnique({
        where: { email: passengerEmail.toLowerCase().trim() },
        include: { passengerProfile: true },
      });
      if (existingUser?.passengerProfile) {
        passengerProfile = { ...existingUser.passengerProfile, user: existingUser };
      } else if (!existingUser) {
        const hash = await bcrypt.hash('Passenger@123', 10);
        const createdUser = await prisma.user.create({
          data: {
            email: passengerEmail.toLowerCase().trim(),
            phone: passengerPhone || `9${Math.floor(100000000 + Math.random() * 900000000)}`,
            passwordHash: hash,
            fullName: passengerName || 'Ride Circle Passenger',
            role: 'PASSENGER',
            passengerProfile: { create: {} },
          },
          include: { passengerProfile: true },
        });
        passengerProfile = { ...createdUser.passengerProfile, user: createdUser };
      }
    }

    if (!passengerProfile) {
      // Default to first seeded passenger if none specified
      passengerProfile = await prisma.passengerProfile.findFirst({ include: { user: true } });
    }
    if (!passengerProfile) {
      return res.status(400).json({ error: 'Passenger profile is required' });
    }

    const route = await calculateRoute([
      { lat: pickupLat, lng: pickupLng },
      { lat: destinationLat, lng: destinationLng },
    ]);

    const fare = await calculateSoloFare({
      vehicleType,
      distanceKm: route.distanceKm,
      seatsBooked: Number(seatsRequired) || 1,
    });

    const rideRequest = await prisma.rideRequest.create({
      data: {
        passengerId: passengerProfile.id,
        vehicleType: vehicleType === 'AUTO' ? 'AUTO' : 'CAR',
        pickupAddress,
        pickupLat,
        pickupLng,
        destinationAddress,
        destinationLat,
        destinationLng,
        seatsRequired: Number(seatsRequired) || 1,
        requestedPickupTime: requestedPickupTime ? new Date(requestedPickupTime) : new Date(),
        estimatedDistanceKm: route.distanceKm,
        estimatedDurationMin: route.durationMin,
        estimatedFare: fare.finalFare,
        status: 'REQUESTED',
      },
      include: {
        passenger: { include: { user: { select: { fullName: true, phone: true, email: true } } } },
      },
    });

    // Notify eligible online drivers in real time
    const io = req.app.get('io');
    if (io) {
      io.to('online_drivers').emit('ride:new_request', {
        ...rideRequest,
        passengerName: rideRequest.passenger.user.fullName,
        routeSource: route.source,
      });
    }

    res.status(201).json({
      rideRequest,
      route,
      fare,
    });
  } catch (err) {
    console.error('[PassengerAPI] create request error:', err);
    res.status(500).json({ error: err.message || 'Failed to create ride request' });
  }
});

// GET /api/passenger/requests/:requestId
router.get('/requests/:requestId', async (req, res) => {
  try {
    const request = await prisma.rideRequest.findUnique({
      where: { id: req.params.requestId },
      include: {
        booking: {
          include: {
            driver: {
              include: {
                user: { select: { fullName: true, phone: true, profilePhoto: true } },
                vehicle: true,
              },
            },
          },
        },
      },
    });
    if (!request) return res.status(404).json({ error: 'Ride request not found' });
    res.json({ request });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch request status' });
  }
});

// POST /api/passenger/bookings/:bookingId/cancel
router.post('/bookings/:bookingId/cancel', async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { reason } = req.body;
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { passenger: { include: { user: true } } },
    });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    await prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: bookingId },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason || 'Cancelled by passenger' },
      });
      await tx.ridePassenger.updateMany({ where: { bookingId }, data: { status: 'CANCELLED' } });

      if (booking.sharedRideId && booking.driverId) {
        const sr = await tx.sharedRide.findUnique({
          where: { id: booking.sharedRideId },
          include: { bookings: true },
        });
        if (sr) {
          const activeRemaining = sr.bookings.filter(
            (b) => b.id !== bookingId && !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status)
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
        const driver = await tx.driver.findUnique({ where: { id: booking.driverId } });
        if (driver) {
          await tx.notification.create({
            data: {
              userId: driver.userId,
              category: 'PASSENGER_CANCELLED',
              title: 'Passenger Cancelled',
              message: `${booking.passenger.user.fullName} (${booking.bookingCode}) cancelled their booking. Seats updated.`,
            },
          });
        }
      }
    });

    const io = req.app.get('io');
    if (io && booking.driverId) {
      io.to(`driver:${booking.driverId}`).emit('booking:passenger_cancelled', { bookingId });
    }

    res.json({ ok: true, message: 'Booking cancelled and seats released' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel booking' });
  }
});

module.exports = router;
