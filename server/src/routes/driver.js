import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  getDriverDashboardData,
  toggleDriverOnline,
  updateRideStatus,
  getRideByTrackingToken,
  createNotification,
} from '../db/repo.js';
import { isValidCoord } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth, requireRole('driver', 'admin'));

router.get('/dashboard', async (req, res) => {
  const data = await getDriverDashboardData(req.user.id);
  if (!data) {
    return res.status(404).json({ error: 'Driver profile not found for this account. Sign in with driver@yaatri.in to preview Driver Dashboard.' });
  }
  res.json(data);
});

router.post('/toggle-online', async (req, res) => {
  const driver = await toggleDriverOnline(req.user.id, req.body.isOnline);
  if (!driver) return res.status(404).json({ error: 'Driver profile not found.' });
  res.json({ driver });
});

router.post('/ride/:token/action', async (req, res) => {
  try {
    const ride = await getRideByTrackingToken(req.params.token);
    if (!ride) return res.status(404).json({ error: 'Ride not found.' });

    const { action, lat, lng } = req.body;
    let nextStatus = ride.status;
    let etaMinutes = ride.eta_minutes;

    if (action === 'accept') {
      nextStatus = 'approaching';
      etaMinutes = 3;
    } else if (action === 'reject') {
      nextStatus = 'searching';
    } else if (action === 'start') {
      nextStatus = 'in_progress';
      etaMinutes = ride.duration_min;
    } else if (action === 'complete') {
      nextStatus = 'completed';
      etaMinutes = 0;
    } else if (action === 'location') {
      if (!isValidCoord(lat, lng)) return res.status(400).json({ error: 'Valid coordinates required.' });
      // smooth step update
      const updated = await updateRideStatus(ride.id, ride.status, { lat: Number(lat), lng: Number(lng), etaMinutes: Math.max(1, (ride.eta_minutes || 4) - 1) });
      const io = req.app.get('io');
      if (io) io.to(`ride:${ride.tracking_token}`).emit('ride:location', { lat: Number(lat), lng: Number(lng), etaMinutes: updated.eta_minutes });
      return res.json({ ride: updated });
    } else {
      return res.status(400).json({ error: 'Unknown driver action.' });
    }

    const updated = await updateRideStatus(ride.id, nextStatus, { lat: isValidCoord(lat, lng) ? Number(lat) : undefined, lng: isValidCoord(lat, lng) ? Number(lng) : undefined, etaMinutes });
    const titleMap = {
      approaching: 'Driver Approaching',
      in_progress: 'Ride Started',
      completed: 'Ride Completed',
      searching: 'Re-matching Driver',
    };
    const notif = await createNotification(ride.booking_user_id, 'ride', titleMap[nextStatus] || 'Ride Update', `Your ride ${ride.booking_code} status is now: ${nextStatus.replace('_', ' ')}.`);

    const io = req.app.get('io');
    if (io) {
      io.to(`ride:${ride.tracking_token}`).emit('ride:update', { status: nextStatus, etaMinutes });
      io.to(`user:${ride.booking_user_id}`).emit('notification:new', notif);
    }

    res.json({ ride: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
