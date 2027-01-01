const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/db');

function setupSockets(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(); // Allow guest/passenger room subscription if needed via explicit join, or authenticate
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        include: { driverProfile: true, passengerProfile: true },
      });
      if (user) {
        socket.user = user;
      }
      next();
    } catch (err) {
      next();
    }
  });

  io.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      if (socket.user.driverProfile) {
        socket.join(`driver:${socket.user.driverProfile.id}`);
        if (socket.user.driverProfile.isOnline) {
          socket.join('online_drivers');
        }
      }
      if (socket.user.passengerProfile) {
        socket.join(`passenger:${socket.user.passengerProfile.id}`);
      }
      if (socket.user.role === 'ADMIN') {
        socket.join('admin');
      }
    }

    socket.on('join:passenger', (passengerId) => {
      if (passengerId) socket.join(`passenger:${passengerId}`);
    });

    socket.on('join:driver', (driverId) => {
      if (driverId) socket.join(`driver:${driverId}`);
    });

    socket.on('ride:join', (trackingToken) => {
      if (trackingToken && typeof trackingToken === 'string') {
        socket.join(`ride:${trackingToken}`);
      }
    });

    socket.on('ride:leave', (trackingToken) => {
      if (trackingToken && typeof trackingToken === 'string') {
        socket.leave(`ride:${trackingToken}`);
      }
    });

    socket.on('driver:location_update', async (payload) => {
      try {
        const { driverId, lat, lng, heading, speed } = payload || {};
        if (!driverId || typeof lat !== 'number' || typeof lng !== 'number') return;

        const driver = await prisma.driver.findUnique({ where: { id: driverId } });
        if (!driver || !driver.isOnline) return;

        await prisma.driver.update({
          where: { id: driverId },
          data: { currentLat: lat, currentLng: lng, lastLocationAt: new Date() },
        });

        // Find active shared ride to broadcast location ONLY to active passengers
        const activeRide = await prisma.sharedRide.findFirst({
          where: { driverId, status: 'ACTIVE' },
          include: { bookings: true },
        });

        if (activeRide) {
          await prisma.locationLog.create({
            data: { driverId, sharedRideId: activeRide.id, lat, lng, heading, speed },
          });

          for (const b of activeRide.bookings) {
            if (!['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.status)) {
              const locPayload = {
                bookingId: b.id,
                bookingCode: b.bookingCode,
                driverId,
                lat,
                lng,
                heading,
                speed,
                updatedAt: new Date().toISOString(),
              };
              io.to(`passenger:${b.passengerId}`).emit('driver:location', locPayload);
              io.to(`ride:${b.bookingCode}`).emit('ride:location', locPayload);
            }
          }
        }

        io.to('admin').emit('admin:driver_location', { driverId, lat, lng });
      } catch (err) {
        console.error('[Socket] location_update error:', err.message);
      }
    });
  });
}

module.exports = setupSockets;
