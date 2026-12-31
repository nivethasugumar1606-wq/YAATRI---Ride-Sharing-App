import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { dbStatus, testPostgresConnection } from './config/db.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { setupSocket } from './socket/index.js';
import { isGeminiConfigured } from './services/gemini.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import geoRoutes from './routes/geo.js';
import rideRoutes from './routes/rides.js';
import driverRoutes from './routes/driver.js';
import adminRoutes from './routes/admin.js';
import aiRoutes from './routes/ai.js';

const app = express();
const server = http.createServer(app);
const io = setupSocket(server);
app.set('io', io);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'], credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'YAATRI 2.0 API',
    database: dbStatus,
    aiMode: isGeminiConfigured() ? 'live' : 'demo',
    paymentMode: env.paymentMode,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/geo', geoRoutes);
app.use('/api/rides', rideRoutes);
app.use('/api/driver', driverRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);

// 404 handler
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

async function start() {
  await testPostgresConnection();
  server.listen(env.port, () => {
    console.log(`\n🚀 YAATRI 2.0 Server listening on http://localhost:${env.port}`);
    console.log(`   Database Mode: ${dbStatus.mode} — ${dbStatus.message}`);
    console.log(`   Gemini AI:     ${isGeminiConfigured() ? 'LIVE' : 'DEMO MODE (set GEMINI_API_KEY in server/.env)'}`);
    console.log(`   Payment Mode:  ${env.paymentMode.toUpperCase()}\n`);
  });
}

start();
