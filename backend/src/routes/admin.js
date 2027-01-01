const express = require('express');
const prisma = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { generateOrUpdateMembershipCard } = require('../services/membershipService');

const router = express.Router();

router.use(authenticate, authorizeRoles('ADMIN'));

// GET /api/admin/drivers
router.get('/drivers', async (req, res) => {
  try {
    const drivers = await prisma.driver.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true, profilePhoto: true } },
        vehicle: true,
        documents: {
          select: {
            id: true,
            docType: true,
            originalFileName: true,
            maskedDocNumber: true,
            expiryDate: true,
            verificationStatus: true,
            providerCheckStatus: true,
            rejectionReason: true,
            extractedDataJson: true,
            uploadedAt: true,
          },
        },
        verification: true,
        membershipCard: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ drivers });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load drivers' });
  }
});

// POST /api/admin/drivers/:driverId/approve
router.post('/drivers/:driverId/approve', async (req, res) => {
  try {
    const { driverId } = req.params;
    const { notes } = req.body;

    const driver = await prisma.driver.findUnique({ where: { id: driverId } });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    await prisma.$transaction(async (tx) => {
      await tx.driverDocument.updateMany({
        where: { driverId },
        data: { verificationStatus: 'VERIFIED', reviewedAt: new Date(), rejectionReason: null },
      });

      await tx.driver.update({
        where: { id: driverId },
        data: { verificationStatus: 'VERIFIED', accountStatus: 'ACTIVE' },
      });

      await tx.driverVerification.upsert({
        where: { driverId },
        update: {
          overallStatus: 'VERIFIED',
          reviewedByAdminId: req.user.id,
          adminNotes: notes || 'Approved by admin',
          verifiedAt: new Date(),
          expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        },
        create: {
          driverId,
          overallStatus: 'VERIFIED',
          reviewedByAdminId: req.user.id,
          adminNotes: notes || 'Approved by admin',
          verifiedAt: new Date(),
          expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        },
      });

      await tx.notification.create({
        data: {
          userId: driver.userId,
          category: 'DOCUMENT_VERIFICATION',
          title: 'Account Verified & Activated',
          message: 'Your documents have been verified. Your Driver Membership Card is now active!',
        },
      });
    });

    const card = await generateOrUpdateMembershipCard(driverId);

    const io = req.app.get('io');
    if (io) {
      io.to(`driver:${driverId}`).emit('driver:verification_updated', {
        verificationStatus: 'VERIFIED',
        accountStatus: 'ACTIVE',
      });
    }

    res.json({ ok: true, card });
  } catch (err) {
    res.status(500).json({ error: 'Failed to approve driver' });
  }
});

// POST /api/admin/documents/:docId/reject
router.post('/documents/:docId/reject', async (req, res) => {
  try {
    const { docId } = req.params;
    const { reason } = req.body;
    if (!reason) return res.status(400).json({ error: 'Rejection reason is required' });

    const doc = await prisma.driverDocument.findUnique({
      where: { id: docId },
      include: { driver: true },
    });
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    await prisma.$transaction(async (tx) => {
      await tx.driverDocument.update({
        where: { id: docId },
        data: { verificationStatus: 'REJECTED', rejectionReason: reason, reviewedAt: new Date() },
      });
      await tx.driver.update({
        where: { id: doc.driverId },
        data: { verificationStatus: 'REJECTED' },
      });
      await tx.driverVerification.updateMany({
        where: { driverId: doc.driverId },
        data: { overallStatus: 'REJECTED', adminNotes: reason, reviewedByAdminId: req.user.id },
      });
      await tx.notification.create({
        data: {
          userId: doc.driver.userId,
          category: 'DOCUMENT_VERIFICATION',
          title: `${doc.docType} Rejected`,
          message: `Reason: ${reason}. Please resubmit your document.`,
        },
      });
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reject document' });
  }
});

// PATCH /api/admin/drivers/:driverId/status
router.patch('/drivers/:driverId/status', async (req, res) => {
  try {
    const { driverId } = req.params;
    const { accountStatus } = req.body; // ACTIVE | SUSPENDED
    const driver = await prisma.driver.update({
      where: { id: driverId },
      data: {
        accountStatus,
        ...(accountStatus === 'SUSPENDED' ? { isOnline: false } : {}),
      },
    });
    await generateOrUpdateMembershipCard(driverId);

    await prisma.notification.create({
      data: {
        userId: driver.userId,
        category: 'MEMBERSHIP_STATUS',
        title: `Account ${accountStatus}`,
        message: `Your driver account status was updated to ${accountStatus}.`,
      },
    });

    res.json({ driver });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update driver account status' });
  }
});

// GET /api/admin/rides
router.get('/rides', async (req, res) => {
  try {
    const rides = await prisma.rideHistory.findMany({
      include: {
        driver: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { rideDate: 'desc' },
      take: 100,
    });
    res.json({ rides });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load ride history' });
  }
});

// GET /api/admin/pricing & PUT /api/admin/pricing
router.get('/pricing', async (req, res) => {
  const rules = await prisma.pricingRule.findMany();
  res.json({ rules });
});

router.put('/pricing', async (req, res) => {
  const { vehicleType, ratePerKm, sharedDiscountFactor } = req.body;
  const updated = await prisma.pricingRule.upsert({
    where: { vehicleType },
    update: { ratePerKm: Number(ratePerKm), sharedDiscountFactor: Number(sharedDiscountFactor) },
    create: { vehicleType, ratePerKm: Number(ratePerKm), sharedDiscountFactor: Number(sharedDiscountFactor) },
  });
  res.json({ rule: updated });
});

module.exports = router;
