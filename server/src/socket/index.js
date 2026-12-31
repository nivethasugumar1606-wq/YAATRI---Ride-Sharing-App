import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function setupSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (token) {
      try {
        const payload = jwt.verify(token, env.jwtSecret);
        socket.user = { id: payload.sub, role: payload.role };
      } catch {
        socket.user = null;
      }
    }
    return next();
  });

  io.on('connection', (socket) => {
    if (socket.user?.id) {
      socket.join(`user:${socket.user.id}`);
    }

    socket.on('ride:join', (trackingToken) => {
      if (trackingToken && typeof trackingToken === 'string' && trackingToken.length <= 96) {
        socket.join(`ride:${trackingToken}`);
      }
    });

    socket.on('ride:leave', (trackingToken) => {
      if (trackingToken) socket.leave(`ride:${trackingToken}`);
    });
  });

  return io;
}
