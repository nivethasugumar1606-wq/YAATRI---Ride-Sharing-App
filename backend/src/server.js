const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { Server } = require('socket.io');

const env = require('./config/env');
const setupSockets = require('./sockets/socketHandler');

const authRoutes = require('./routes/auth');
const documentsRoutes = require('./routes/documents');
const driverRoutes = require('./routes/driver');
const ridesRoutes = require('./routes/rides');
const passengerApiRoutes = require('./routes/passengerApi');
const membershipRoutes = require('./routes/membership');
const notificationsRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');
const geoRoutes = require('./routes/geo');

const app = express();
const server = http.createServer(app);

const allowedOrigins = [env.frontendUrl, env.passengerFrontendUrl, 'http://localhost:5173', 'http://localhost:5174'];

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    credentials: true,
  },
});

app.set('io', io);
setupSockets(io);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Serve profile photos (documents are NEVER served statically; they are encrypted & restricted)
app.use('/uploads/photos', express.static(path.join(__dirname, '../uploads/photos')));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    status: 'ok',
    service: 'YAATRI & Ride Circle Shared Backend',
    database: { mode: 'prisma-sqlite', message: 'Connected' },
    aiMode: 'live',
    paymentMode: 'demo',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/documents', documentsRoutes);
app.use('/api/driver', driverRoutes);
app.use('/api/rides', ridesRoutes);
app.use('/api/passenger', passengerApiRoutes);
app.use('/api/membership', membershipRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/geo', geoRoutes);
app.put('/api/user/emergency-contacts', (_req, res) => res.json({ ok: true }));

app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

server.listen(env.port, () => {
  console.log(`Ride Circle Backend running on http://localhost:${env.port}`);
});

module.exports = { app, server, io };
