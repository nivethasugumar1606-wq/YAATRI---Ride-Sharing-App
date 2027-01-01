const express = require('express');
const prisma = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { photoUpload } = require('../middleware/upload');

const router = express.Router();

// GET /api/driver/dashboard
router.get('/dashboard', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const driver = await prisma.driver.findUnique({
      where: { userId: req.user.id },
      include: { vehicle: true, membershipCard: true },
    });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const todaysRides = await prisma.rideHistory.count({
      where: {
        driverId: driver.id,
        status: 'COMPLETED',
        completedAt: { gte: startOfToday },
      },
    });

    const recentHistory = await prisma.rideHistory.findMany({
      where: { driverId: driver.id },
      orderBy: { rideDate: 'desc' },
      take: 6,
    });

    const activeSharedRide = await prisma.sharedRide.findFirst({
      where: { driverId: driver.id, status: 'ACTIVE' },
      include: {
        bookings: {
          where: { status: { notIn: ['COMPLETED', 'CANCELLED', 'REJECTED'] } },
          include: { passenger: { include: { user: { select: { fullName: true, phone: true, email: true } } } } },
          orderBy: { pickupOrder: 'asc' },
        },
      },
    });

    res.json({
      stats: {
        totalRides: driver.totalRides,
        completedRides: driver.completedRides,
        todaysRides,
        totalEarnings: Number(driver.totalEarnings.toFixed(2)),
        availableSeats: activeSharedRide ? activeSharedRide.availableSeats : driver.vehicle?.availableSeats || 0,
        totalSeats: driver.vehicle?.totalSeats || 4,
        averageRating: driver.averageRating,
      },
      driver,
      activeSharedRide,
      recentHistory,
    });
  } catch (err) {
    console.error('[Driver] dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard' });
  }
});

// PATCH /api/driver/availability
router.patch('/availability', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const { isOnline, lat, lng } = req.body;
    const driver = await prisma.driver.findUnique({ where: { userId: req.user.id } });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    if (isOnline && driver.accountStatus !== 'ACTIVE') {
      return res.status(403).json({
        error: 'Your account must be verified and active before going Online.',
      });
    }

    const updated = await prisma.driver.update({
      where: { id: driver.id },
      data: {
        isOnline: Boolean(isOnline),
        ...(typeof lat === 'number' && typeof lng === 'number'
          ? { currentLat: lat, currentLng: lng, lastLocationAt: new Date() }
          : {}),
      },
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('driver:availability_changed', {
        driverId: updated.id,
        isOnline: updated.isOnline,
      });
    }

    res.json({ isOnline: updated.isOnline, driver: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update availability' });
  }
});

// POST /api/driver/location
router.post('/location', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const { lat, lng, heading, speed } = req.body;
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return res.status(400).json({ error: 'Valid lat and lng coordinates required' });
    }
    const driver = await prisma.driver.findUnique({ where: { userId: req.user.id } });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    await prisma.driver.update({
      where: { id: driver.id },
      data: { currentLat: lat, currentLng: lng, lastLocationAt: new Date() },
    });

    res.json({ ok: true, lat, lng });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update location' });
  }
});

// GET /api/driver/history
router.get('/history', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const driver = await prisma.driver.findUnique({ where: { userId: req.user.id } });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    const { search = '', status = 'ALL', date = '', page = '1', limit = '10' } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));

    const where = { driverId: driver.id };
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (date) {
      const start = new Date(date);
      const end = new Date(date);
      end.setDate(end.getDate() + 1);
      where.rideDate = { gte: start, lt: end };
    }
    if (search.trim()) {
      where.OR = [
        { bookingCode: { contains: search.trim() } },
        { passengerName: { contains: search.trim() } },
        { pickupAddress: { contains: search.trim() } },
        { destinationAddress: { contains: search.trim() } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.rideHistory.findMany({
        where,
        orderBy: { rideDate: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        include: { booking: { include: { fareCalculation: true, rating: true } } },
      }),
      prisma.rideHistory.count({ where }),
    ]);

    res.json({
      items,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load ride history' });
  }
});

// GET /api/driver/performance
router.get('/performance', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const driver = await prisma.driver.findUnique({ where: { userId: req.user.id } });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - 6);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const allHistory = await prisma.rideHistory.findMany({
      where: { driverId: driver.id },
      orderBy: { rideDate: 'asc' },
    });

    const todaysRides = allHistory.filter((h) => h.status === 'COMPLETED' && h.rideDate >= startOfToday).length;
    const weekRides = allHistory.filter((h) => h.status === 'COMPLETED' && h.rideDate >= startOfWeek).length;
    const monthRides = allHistory.filter((h) => h.status === 'COMPLETED' && h.rideDate >= startOfMonth).length;

    // Build 7-day chart series
    const dailySeries = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startOfToday);
      d.setDate(d.getDate() - i);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const dayItems = allHistory.filter((h) => h.rideDate >= d && h.rideDate < next);
      dailySeries.push({
        label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
        completed: dayItems.filter((h) => h.status === 'COMPLETED').length,
        cancelled: dayItems.filter((h) => h.status === 'CANCELLED').length,
        earnings: dayItems.filter((h) => h.status === 'COMPLETED').reduce((s, h) => s + h.fare, 0),
      });
    }

    const earningsList = await prisma.driverEarning.findMany({
      where: { driverId: driver.id },
      orderBy: { earnedAt: 'desc' },
      take: 30,
      include: { booking: true },
    });

    res.json({
      summary: {
        totalRidesAttended: driver.totalRides,
        completedRides: driver.completedRides,
        cancelledRides: driver.cancelledRides,
        todaysRides,
        weekRides,
        monthRides,
        totalDistanceKm: Number(driver.totalDistanceKm.toFixed(2)),
        totalEarnings: Number(driver.totalEarnings.toFixed(2)),
        averageRating: driver.averageRating,
      },
      dailySeries,
      earningsList,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load performance analytics' });
  }
});

// PATCH /api/driver/profile
router.patch('/profile', authenticate, authorizeRoles('DRIVER'), photoUpload.single('profilePhoto'), async (req, res) => {
  try {
    const { fullName, address, phone, model, color, registrationNumber, notifPreferences } = req.body;
    const driver = await prisma.driver.findUnique({
      where: { userId: req.user.id },
      include: { vehicle: true },
    });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    const userUpdate = {};
    if (fullName) userUpdate.fullName = fullName.trim();
    if (phone) userUpdate.phone = phone.trim();
    if (req.file) userUpdate.profilePhoto = `/uploads/photos/${req.file.filename}`;

    if (Object.keys(userUpdate).length > 0) {
      await prisma.user.update({ where: { id: req.user.id }, data: userUpdate });
    }

    const driverUpdate = {};
    if (address !== undefined) driverUpdate.address = address;
    if (notifPreferences) {
      driverUpdate.notifPreferences = typeof notifPreferences === 'string'
        ? notifPreferences
        : JSON.stringify(notifPreferences);
    }

    let triggeredReverification = false;
    if (registrationNumber && driver.vehicle && registrationNumber.toUpperCase().trim() !== driver.vehicle.registrationNumber) {
      triggeredReverification = true;
      driverUpdate.verificationStatus = 'UNDER_REVIEW';
      await prisma.vehicle.update({
        where: { id: driver.vehicle.id },
        data: { registrationNumber: registrationNumber.toUpperCase().trim() },
      });
    } else if (driver.vehicle && (model || color)) {
      await prisma.vehicle.update({
        where: { id: driver.vehicle.id },
        data: {
          ...(model ? { model } : {}),
          ...(color ? { color } : {}),
        },
      });
    }

    if (Object.keys(driverUpdate).length > 0) {
      await prisma.driver.update({ where: { id: driver.id }, data: driverUpdate });
    }

    res.json({
      message: triggeredReverification
        ? 'Profile updated. Vehicle registration change triggered re-verification.'
        : 'Profile updated successfully.',
      triggeredReverification,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to update profile' });
  }
});

module.exports = router;
