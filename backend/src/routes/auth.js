const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const env = require('../config/env');
const { authenticate } = require('../middleware/auth');
const { photoUpload } = require('../middleware/upload');
const { generateOrUpdateMembershipCard } = require('../services/membershipService');

const router = express.Router();

function signToken(user) {
  return jwt.sign({ userId: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

// POST /api/auth/register-driver
router.post('/register-driver', photoUpload.single('profilePhoto'), async (req, res) => {
  try {
    const {
      fullName,
      dob,
      phone,
      email,
      gender,
      address,
      vehicleType,
      registrationNumber,
      model,
      color,
      totalSeats,
      availableSeats,
      password,
    } = req.body;

    if (!fullName || !phone || !email || !password || !registrationNumber || !vehicleType) {
      return res.status(400).json({ error: 'All required personal, vehicle, and account fields must be provided' });
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: email.toLowerCase() }, { phone }] },
    });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email or mobile number already exists' });
    }

    const existingVehicle = await prisma.vehicle.findUnique({
      where: { registrationNumber: registrationNumber.toUpperCase().trim() },
    });
    if (existingVehicle) {
      return res.status(409).json({ error: 'A vehicle with this registration number is already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const uniqueDriverId = `RC-DRV-${Math.floor(100000 + Math.random() * 900000)}`;
    const profilePhoto = req.file ? `/uploads/photos/${req.file.filename}` : null;

    const totalSeatsInt = Math.max(1, parseInt(totalSeats || (vehicleType === 'AUTO' ? '3' : '4'), 10));
    const availSeatsInt = Math.min(totalSeatsInt, Math.max(1, parseInt(availableSeats || String(totalSeatsInt), 10)));

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: email.toLowerCase().trim(),
          phone: phone.trim(),
          passwordHash,
          fullName: fullName.trim(),
          role: 'DRIVER',
          profilePhoto,
        },
      });

      const driver = await tx.driver.create({
        data: {
          userId: user.id,
          uniqueDriverId,
          dob: dob || '',
          gender: gender || 'Prefer not to say',
          address: address || '',
          accountStatus: 'PENDING_VERIFICATION',
          verificationStatus: 'PENDING',
        },
      });

      const vehicle = await tx.vehicle.create({
        data: {
          driverId: driver.id,
          vehicleType: vehicleType === 'AUTO' ? 'AUTO' : 'CAR',
          registrationNumber: registrationNumber.toUpperCase().trim(),
          model: model || 'Standard',
          color: color || 'White',
          totalSeats: totalSeatsInt,
          availableSeats: availSeatsInt,
        },
      });

      await tx.driverVerification.create({
        data: {
          driverId: driver.id,
          overallStatus: 'PENDING',
          aadhaarProviderStatus: 'MANUAL_REVIEW_REQUIRED',
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          category: 'DOCUMENT_VERIFICATION',
          title: 'Registration Submitted',
          message: 'Please upload your required identity and vehicle documents to complete verification.',
        },
      });

      return { user, driver, vehicle };
    });

    await generateOrUpdateMembershipCard(result.driver.id);

    const token = signToken(result.user);
    res.status(201).json({
      token,
      user: {
        id: result.user.id,
        fullName: result.user.fullName,
        email: result.user.email,
        phone: result.user.phone,
        role: result.user.role,
        profilePhoto: result.user.profilePhoto,
      },
      driver: result.driver,
      vehicle: result.vehicle,
    });
  } catch (err) {
    console.error('[Auth] register-driver error:', err);
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/phone and password are required' });
    }

    const clean = identifier.trim();
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: clean.toLowerCase() }, { phone: clean }],
      },
      include: {
        driverProfile: {
          include: { vehicle: true, membershipCard: true, verification: true },
        },
        passengerProfile: true,
      },
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signToken(user);
    res.json({
      token,
      emergencyContacts: [],
      safetyPrompt: null,
      user: {
        id: user.id,
        fullName: user.fullName,
        name: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        profilePhoto: user.profilePhoto,
        driverProfile: user.driverProfile,
        passengerProfile: user.passengerProfile,
      },
    });
  } catch (err) {
    console.error('[Auth] login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { identifier } = req.body;
    if (!identifier) return res.status(400).json({ error: 'Email or phone is required' });
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: identifier.toLowerCase().trim() }, { phone: identifier.trim() }] },
    });
    if (!user) {
      return res.json({ message: 'If an account exists, password reset instructions have been sent.' });
    }
    res.json({
      message: 'Password reset instructions prepared for your registered email/phone.',
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to process password reset' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: {
      driverProfile: {
        include: {
          vehicle: true,
          membershipCard: true,
          verification: true,
          documents: {
            select: {
              id: true,
              docType: true,
              originalFileName: true,
              mimeType: true,
              fileSize: true,
              maskedDocNumber: true,
              expiryDate: true,
              verificationStatus: true,
              providerCheckStatus: true,
              rejectionReason: true,
              extractedDataJson: true,
              uploadedAt: true,
              reviewedAt: true,
            },
          },
        },
      },
      passengerProfile: true,
    },
  });
  res.json({
    user: user ? { ...user, name: user.fullName } : null,
    emergencyContacts: [],
    missingEmergencyContact: false,
  });
});

// POST /api/auth/signup (Passenger Signup for YAATRI Passenger Website)
router.post('/signup', async (req, res) => {
  try {
    const { fullName, name, email, phone, password } = req.body;
    const finalName = (fullName || name || '').trim();
    if (!finalName || !email || !phone || !password) {
      return res.status(400).json({ error: 'Name, email, phone, and password are required' });
    }
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: email.toLowerCase().trim() }, { phone: phone.trim() }] },
    });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email or mobile number already exists' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.user.create({
      data: {
        email: email.toLowerCase().trim(),
        phone: phone.trim(),
        passwordHash,
        fullName: finalName,
        role: 'PASSENGER',
        passengerProfile: { create: {} },
      },
      include: { passengerProfile: true },
    });
    const token = signToken(created);
    res.status(201).json({
      token,
      emergencyContacts: [],
      missingEmergencyContact: false,
      user: {
        id: created.id,
        fullName: created.fullName,
        name: created.fullName,
        email: created.email,
        phone: created.phone,
        role: created.role,
        passengerProfile: created.passengerProfile,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Signup failed' });
  }
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  res.json({ ok: true });
});

// POST /api/auth/change-password
router.post('/change-password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Valid current password and new password (min 6 chars) required' });
    }
    const valid = await bcrypt.compare(currentPassword, req.user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash } });
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update password' });
  }
});

module.exports = router;
