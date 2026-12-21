import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import { Server as SocketIOServer } from 'socket.io';
import { registerAuthRoutes } from './api/auth-routes.js';
import { registerAdminRoutes } from './api/admin-routes.js';
import { registerPlayerRoutes } from './api/player-routes.js';
import { registerLiveRoutes } from './api/live-routes.js';
import { attachRealtimeGateway } from './realtime/socket.js';
import { arenaStore } from './infrastructure/store/local-store.js';

const PORT = Number(process.env.PORT ?? process.env.SERVER_PORT ?? 4000);
const RAW_CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:3000';
const ALLOWED_ORIGINS = RAW_CORS_ORIGIN.split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const corsOriginOption =
  ALLOWED_ORIGINS.length <= 1 ? (ALLOWED_ORIGINS[0] ?? 'http://localhost:3000') : ALLOWED_ORIGINS;

async function bootstrap() {
  await arenaStore.initPersistence();
  const app = Fastify({ logger: true, trustProxy: true });

  await app.register(cors, {
    origin: corsOriginOption,
    credentials: true,
  });

  await app.register(cookie);

  app.get('/health', async () => ({
    status: 'ok',
    service: 'quiz-arena-server',
    storageMode: arenaStore.storageMode,
    serverTimeMs: Date.now(),
  }));

  await registerAuthRoutes(app);
  await registerAdminRoutes(app);
  await registerPlayerRoutes(app);
  await registerLiveRoutes(app);

  const io = new SocketIOServer(app.server, {
    cors: {
      origin: corsOriginOption,
      credentials: true,
    },
  });

  attachRealtimeGateway(io);

  await app.listen({ port: PORT, host: '0.0.0.0' });
}

bootstrap().catch((err) => {
  console.error('Failed to start QUIZ ARENA server:', err);
  process.exit(1);
});
