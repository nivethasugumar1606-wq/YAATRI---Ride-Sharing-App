const express = require('express');
const prisma = require('../config/db');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { generateOrUpdateMembershipCard, buildMembershipCardPdfStream } = require('../services/membershipService');

const router = express.Router();

// GET /api/membership/card
router.get('/card', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const driver = await prisma.driver.findUnique({
      where: { userId: req.user.id },
      include: { user: true, vehicle: true },
    });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    const card = await generateOrUpdateMembershipCard(driver.id);
    res.json({
      card,
      driver: {
        uniqueDriverId: driver.uniqueDriverId,
        fullName: driver.user.fullName,
        profilePhoto: driver.user.profilePhoto,
        verificationStatus: driver.verificationStatus,
        accountStatus: driver.accountStatus,
        vehicle: driver.vehicle,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load membership card' });
  }
});

// GET /api/membership/card/pdf
router.get('/card/pdf', authenticate, authorizeRoles('DRIVER'), async (req, res) => {
  try {
    const driver = await prisma.driver.findUnique({
      where: { userId: req.user.id },
      include: { user: true, vehicle: true },
    });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    const card = await generateOrUpdateMembershipCard(driver.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="RideCircle-Membership-${driver.uniqueDriverId}.pdf"`);
    const pdfStream = buildMembershipCardPdfStream(card, driver);
    pdfStream.pipe(res);
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate membership PDF' });
  }
});

// GET /api/membership/verify/:uniqueDriverId (Public QR scan endpoint)
router.get('/verify/:uniqueDriverId', async (req, res) => {
  try {
    const card = await prisma.membershipCard.findFirst({
      where: { uniqueDriverId: req.params.uniqueDriverId },
    });
    if (!card) return res.status(404).json({ error: 'Membership card not found' });
    res.json({
      valid: card.membershipStatus === 'ACTIVE' && card.verificationStatus === 'VERIFIED',
      cardNumber: card.cardNumber,
      uniqueDriverId: card.uniqueDriverId,
      driverName: card.driverName,
      vehicleType: card.vehicleType,
      maskedVehicleReg: card.maskedVehicleReg,
      verificationStatus: card.verificationStatus,
      membershipStatus: card.membershipStatus,
      expiresAt: card.expiresAt,
    });
  } catch (err) {
    res.status(500).json({ error: 'Verification lookup failed' });
  }
});

module.exports = router;
