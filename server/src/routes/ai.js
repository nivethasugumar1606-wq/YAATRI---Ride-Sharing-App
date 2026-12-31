import { Router } from 'express';
import { chatWithCompanion, isGeminiConfigured } from '../services/gemini.js';
import { getCoimbatoreWeather } from '../services/weather.js';
import { getDemandMultiplier } from '../services/fareEngine.js';
import { sanitizeText } from '../middleware/validate.js';

const router = Router();

router.get('/status', (_req, res) => {
  const demand = getDemandMultiplier();
  res.json({
    geminiConfigured: isGeminiConfigured(),
    mode: isGeminiConfigured() ? 'live' : 'demo',
    demand,
  });
});

router.post('/chat', async (req, res) => {
  try {
    const message = sanitizeText(req.body.message, 600);
    if (!message) return res.status(400).json({ error: 'Please type a question for Yaatri Smart Companion.' });
    const history = Array.isArray(req.body.history) ? req.body.history : [];
    const weather = await getCoimbatoreWeather();
    const result = await chatWithCompanion({
      message,
      history,
      context: { ...(req.body.context || {}), weather },
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
