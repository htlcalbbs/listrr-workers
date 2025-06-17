import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { jwt } from 'hono/jwt';
import { authRoutes } from './routes/auth';
import { listRoutes } from './routes/lists';
import { traktRoutes } from './routes/trakt';
import { userRoutes } from './routes/user';

export interface Env {
  DB: D1Database;
  CACHE: KVNamespace;
  SESSIONS: KVNamespace;
  TRAKT_CLIENT_ID: string;
  TRAKT_CLIENT_SECRET: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  DISCORD_CLIENT_ID: string;
  DISCORD_CLIENT_SECRET: string;
  JWT_SECRET: string;
  ENVIRONMENT: string;
  FRONTEND_URL?: string;
}

const app = new Hono<{ Bindings: Env }>();

// Global middleware
app.use('*', cors({
  origin: ['http://localhost:3000', 'https://listrr.pro'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// Root endpoint
app.get('/', (c) => {
  return c.json({
    name: 'Listrr Workers API',
    version: '1.0.0',
    description: 'Automated Trakt.tv list management service',
    environment: c.env.ENVIRONMENT,
    endpoints: {
      health: '/health',
      auth: '/api/auth/*',
      lists: '/api/lists/*',
      trakt: '/api/trakt/*',
      user: '/api/user/*'
    },
    documentation: 'https://github.com/htlcalbbs/listrr-workers'
  });
});

// Health check endpoint
app.get('/health', (c) => {
  return c.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    environment: c.env.ENVIRONMENT 
  });
});

// API routes
app.route('/api/auth', authRoutes);
app.route('/api/lists', listRoutes);
app.route('/api/trakt', traktRoutes);
app.route('/api/user', userRoutes);

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not Found' }, 404);
});

// Error handler
app.onError((err, c) => {
  console.error('Application error:', err);
  return c.json({ 
    error: 'Internal Server Error',
    message: c.env.ENVIRONMENT === 'development' ? err.message : 'Something went wrong'
  }, 500);
});

export default app;
