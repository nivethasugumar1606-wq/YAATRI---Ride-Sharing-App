import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  findUserById,
  publicUser,
  updateUserPreferences,
  getEmergencyContacts,
  saveEmergencyContacts,
  getWallet,
  addWalletTopup,
  getRewards,
  redeemRewardPoints,
  getNotifications,
  markNotificationRead,
  getSavedLocations,
  addSavedLocation,
  deleteSavedLocation,
  getUserTrips,
} from '../db/repo.js';
import { isValidIndianPhone, sanitizeText } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth);

router.get('/profile', async (req, res) => {
  try {
    const [user, emergencyContacts, walletData, rewards, savedLocations, trips] = await Promise.all([
      findUserById(req.user.id),
      getEmergencyContacts(req.user.id),
      getWallet(req.user.id),
      getRewards(req.user.id),
      getSavedLocations(req.user.id),
      getUserTrips(req.user.id),
    ]);
    res.json({
      user: publicUser(user),
      emergencyContacts,
      wallet: walletData.wallet,
      rewards,
      savedLocations,
      stats: {
        totalTrips: trips.length,
        completedTrips: trips.filter((t) => t.status === 'completed').length,
        sharedTrips: trips.filter((t) => t.is_shared).length,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/profile', async (req, res) => {
  try {
    const fullName = req.body.fullName ? sanitizeText(req.body.fullName, 120) : undefined;
    const language = ['en', 'ta', 'hi'].includes(req.body.language) ? req.body.language : undefined;
    const shareLiveLocationDefault =
      typeof req.body.shareLiveLocationDefault === 'boolean' ? req.body.shareLiveLocationDefault : undefined;
    const updated = await updateUserPreferences(req.user.id, { fullName, language, shareLiveLocationDefault });
    res.json({ user: publicUser(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/emergency-contacts', async (req, res) => {
  const contacts = await getEmergencyContacts(req.user.id);
  res.json({ contacts });
});

router.put('/emergency-contacts', async (req, res) => {
  try {
    const input = Array.isArray(req.body.contacts) ? req.body.contacts : [];
    const cleaned = [];
    for (let i = 0; i < Math.min(3, input.length); i++) {
      const c = input[i];
      const phone = sanitizeText(c.contactPhone || c.phone, 15);
      const name = sanitizeText(c.contactName || c.name, 120) || `Emergency Contact ${i + 1}`;
      if (!phone) continue;
      if (!isValidIndianPhone(phone)) {
        return res.status(400).json({ error: `Emergency Contact ${i + 1}: enter a valid 10-digit Indian mobile number.` });
      }
      cleaned.push({ slotNumber: i + 1, contactName: name, contactPhone: phone, relationship: sanitizeText(c.relationship, 60) || 'Trusted Contact' });
    }
    const saved = await saveEmergencyContacts(req.user.id, cleaned);
    res.json({ contacts: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/wallet', async (req, res) => {
  res.json(await getWallet(req.user.id));
});

router.post('/wallet/topup', async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount < 10 || amount > 50000) {
      return res.status(400).json({ error: 'Top-up amount must be between ₹10 and ₹50,000.' });
    }
    const data = await addWalletTopup(req.user.id, amount, sanitizeText(req.body.method || 'demo_upi', 30));
    res.json({ ...data, notice: 'Demo payment mode active — no real money was charged.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/rewards', async (req, res) => {
  const [walletData, rewards] = await Promise.all([getWallet(req.user.id), getRewards(req.user.id)]);
  res.json({ rewardPoints: walletData.wallet.reward_points, rewards });
});

router.post('/rewards/redeem', async (req, res) => {
  try {
    const points = Number(req.body.points || 100);
    const data = await redeemRewardPoints(req.user.id, points);
    res.json({ ...data, message: `Redeemed ${points} points into ₹${Math.floor(points / 10)} demo wallet credit.` });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/notifications', async (req, res) => {
  res.json({ notifications: await getNotifications(req.user.id) });
});

router.post('/notifications/read', async (req, res) => {
  const notifications = await markNotificationRead(req.user.id, req.body.id || 'all');
  res.json({ notifications });
});

router.get('/saved-locations', async (req, res) => {
  res.json({ locations: await getSavedLocations(req.user.id) });
});

router.post('/saved-locations', async (req, res) => {
  try {
    const label = sanitizeText(req.body.label, 40);
    const areaName = sanitizeText(req.body.areaName, 160);
    if (!label || !areaName) return res.status(400).json({ error: 'Label and area are required.' });
    const row = await addSavedLocation(req.user.id, { label, areaName, lat: req.body.lat, lng: req.body.lng });
    res.status(201).json({ location: row });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/saved-locations/:id', async (req, res) => {
  await deleteSavedLocation(req.user.id, req.params.id);
  res.json({ ok: true });
});

export default router;
