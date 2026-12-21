import http from 'node:http';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { Server as SocketIOServer } from 'socket.io';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { users } from './src/db/schema.ts';
import { createApp } from './src/server/app.ts';
import { resolveUserByToken, SESSION_COOKIE_NAME } from './src/server/auth.ts';
import { canAccessCommunityFeatures } from './src/utils/pridvianRules.ts';

dotenv.config();

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  }
  return out;
}

function getAllowedSocketOrigins(): string[] {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const list = ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173'];
  if (configured) list.push(configured);
  return list;
}

async function startServer() {
  const app = createApp();

  // HTTP server + Socket.IO for real-time messaging, presence, and WebRTC signaling (local/Node runtime)
  const server = http.createServer(app);
  const allowedOrigins = getAllowedSocketOrigins();
  const io = new SocketIOServer(server, {
    path: '/socket.io',
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    },
  });

  app.set('io', io);

  const voiceSocketsByRoom = new Map<number, Map<number, string>>();

  io.use(async (socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token;
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token =
        typeof authToken === 'string' && authToken.trim()
          ? authToken.trim()
          : cookies[SESSION_COOKIE_NAME];
      if (!token) {
        next(new Error('Unauthorized'));
        return;
      }
      const user = await resolveUserByToken(token);
      if (!user || !canAccessCommunityFeatures(user)) {
        next(new Error('Forbidden'));
        return;
      }
      socket.data.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.data.user;
    if (!user) return;

    await db
      .update(users)
      .set({ isOnline: true, lastSeenAt: new Date().toISOString() })
      .where(eq(users.id, user.id));

    socket.on('conv:join', (conversationId: number) => {
      if (Number.isInteger(conversationId) && conversationId > 0) {
        socket.join(`conv:${conversationId}`);
      }
    });

    socket.on('conv:leave', (conversationId: number) => {
      if (Number.isInteger(conversationId) && conversationId > 0) {
        socket.leave(`conv:${conversationId}`);
      }
    });

    socket.on('chat:typing', (payload: { conversationId: number; isTyping: boolean }) => {
      if (Number.isInteger(payload?.conversationId) && payload.conversationId > 0) {
        socket.to(`conv:${payload.conversationId}`).emit('chat:typing', {
          conversationId: payload.conversationId,
          userId: user.id,
          fullName: user.fullName,
          isTyping: Boolean(payload.isTyping),
        });
      }
    });

    socket.on('voice:join-room', (roomId: number) => {
      if (!Number.isInteger(roomId) || roomId <= 0) return;
      socket.join(`voice:${roomId}`);
      if (!voiceSocketsByRoom.has(roomId)) {
        voiceSocketsByRoom.set(roomId, new Map());
      }
      const roomMap = voiceSocketsByRoom.get(roomId)!;
      const existingPeers = Array.from(roomMap.entries())
        .filter(([uid]) => uid !== user.id)
        .map(([uid, sid]) => ({ userId: uid, socketId: sid }));

      roomMap.set(user.id, socket.id);
      socket.emit('voice:existing-peers', { roomId, peers: existingPeers });
      socket.to(`voice:${roomId}`).emit('voice:peer-joined', {
        roomId,
        userId: user.id,
        fullName: user.fullName,
        socketId: socket.id,
      });
    });

    socket.on('voice:leave-room', (roomId: number) => {
      if (!Number.isInteger(roomId) || roomId <= 0) return;
      socket.leave(`voice:${roomId}`);
      voiceSocketsByRoom.get(roomId)?.delete(user.id);
      socket.to(`voice:${roomId}`).emit('voice:peer-left', {
        roomId,
        userId: user.id,
        socketId: socket.id,
      });
    });

    socket.on(
      'voice:signal',
      (payload: { targetSocketId: string; roomId: number; signal: unknown }) => {
        if (typeof payload?.targetSocketId === 'string' && payload.targetSocketId) {
          io.to(payload.targetSocketId).emit('voice:signal', {
            fromSocketId: socket.id,
            fromUserId: user.id,
            roomId: payload.roomId,
            signal: payload.signal,
          });
        }
      }
    );

    socket.on('disconnect', () => {
      for (const [roomId, roomMap] of voiceSocketsByRoom.entries()) {
        if (roomMap.get(user.id) === socket.id) {
          roomMap.delete(user.id);
          socket.to(`voice:${roomId}`).emit('voice:peer-left', {
            roomId,
            userId: user.id,
            socketId: socket.id,
          });
        }
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`PRIDVIAN server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PRIDVIAN server:', err);
  process.exit(1);
});
