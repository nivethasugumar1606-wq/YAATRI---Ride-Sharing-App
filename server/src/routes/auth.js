import { Router } from 'express';
import bcrypt from 'bcryptjs';
import {
  findUserByIdentifier,
  findUserById,
  createUser,
  getEmergencyContacts,
  saveEmergencyContacts,
  publicUser,
} from '../db/repo.js';
import { signToken, setAuthCookie, clearAuthCookie, requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { isValidIndianPhone, sanitizeText } from '../middleware/validate.js';

const router = Router();

router.post('/signup', authLimiter, async (req, res) => {
  try {
    const fullName = sanitizeText(req.body.fullName, 120);
    const email = sanitizeText(req.body.email, 160).toLowerCase();
    const phone = sanitizeText(req.body.phone, 15);
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirmPassword || '');
    const emergencyName = sanitizeText(req.body.emergencyContactName, 120);
    const emergencyPhone = sanitizeText(req.body.emergencyContactPhone, 15);

    if (!fullName || fullName.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (!isValidIndianPhone(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number starting with 6-9.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    if (password !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match.' });
    if (emergencyPhone && !isValidIndianPhone(emergencyPhone)) {
      return res.status(400).json({ error: 'Emergency contact number must be a valid 10-digit Indian mobile number.' });
    }

    const existsEmail = await findUserByIdentifier(email);
    const existsPhone = await findUserByIdentifier(phone);
    if (existsEmail || existsPhone) {
      return res.status(409).json({ error: 'An account with this email or mobile number already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await createUser({ fullName, email, phone, passwordHash, role: 'passenger' });

    if (emergencyName && emergencyPhone) {
      await saveEmergencyContacts(user.id, [{ slotNumber: 1, contactName: emergencyName, contactPhone: emergencyPhone, relationship: 'Primary Emergency' }]);
    }

    const emergencyContacts = await getEmergencyContacts(user.id);
    const token = signToken(user);
    setAuthCookie(res, token);

    res.status(201).json({
      token,
      user: publicUser(user),
      emergencyContacts,
      missingEmergencyContact: emergencyContacts.length === 0,
    });
  } catch (err) {
    res.status(500).json({ error: 'Could not create account: ' + err.message });
  }
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const identifier = sanitizeText(req.body.identifier || req.body.email, 160);
    const password = String(req.body.password || '');
    if (!identifier || !password) return res.status(400).json({ error: 'Please enter email/mobile and password.' });

    const user = await findUserByIdentifier(identifier);
    if (!user) return res.status(401).json({ error: 'Invalid credentials. Please check and try again.' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials. Please check and try again.' });

    const emergencyContacts = await getEmergencyContacts(user.id);
    const token = signToken(user);
    setAuthCookie(res, token);

    res.json({
      token,
      user: publicUser(user),
      emergencyContacts,
      missingEmergencyContact: emergencyContacts.length === 0,
      safetyPrompt: emergencyContacts.length === 0 ? 'Add an emergency contact to improve your ride safety.' : null,
    });
  } catch (err) {
    res.status(500).json({ error: 'Login failed: ' + err.message });
  }
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await findUserById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const emergencyContacts = await getEmergencyContacts(user.id);
    res.json({
      user: publicUser(user),
      emergencyContacts,
      missingEmergencyContact: emergencyContacts.length === 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
