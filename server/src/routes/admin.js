import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getAdminOverview, updateDriverVerification, resolveSafetyIncident } from '../db/repo.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/overview', async (_req, res) => {
  try {
    res.json(await getAdminOverview());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/drivers/:id/verify', async (req, res) => {
  const status = ['verified', 'pending', 'rejected', 'suspended'].includes(req.body.status) ? req.body.status : 'verified';
  const driver = await updateDriverVerification(req.params.id, status);
  if (!driver) return res.status(404).json({ error: 'Driver not found.' });
  res.json({ driver });
});

router.put('/incidents/:id', async (req, res) => {
  const status = ['active', 'resolved', 'cancelled'].includes(req.body.status) ? req.body.status : 'resolved';
  const incident = await resolveSafetyIncident(req.params.id, status);
  if (!incident) return res.status(404).json({ error: 'Incident not found.' });
  res.json({ incident });
});

export default router;
