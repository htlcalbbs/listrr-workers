import { Hono } from 'hono';
import { z } from 'zod';
import type { Env } from '../index';
import { AuthService } from '../services/auth';
import { jwtAuth } from '../middleware/auth';

export const authRoutes = new Hono<{ Bindings: Env }>();

// Login endpoint
authRoutes.post('/login', async (c) => {
  const body = await c.req.json();
  const loginSchema = z.object({
    provider: z.enum(['trakt', 'github', 'discord']),
    code: z.string(),
    state: z.string().optional(),
  });

  try {
    const { provider, code, state } = loginSchema.parse(body);
    const authService = new AuthService(c.env);
    
    const result = await authService.exchangeCodeForToken(provider, code, state);
    
    if (result.success) {
      return c.json({
        success: true,
        token: result.token,
        user: result.user,
      });
    } else {
      return c.json({ error: result.error }, 400);
    }
  } catch (error) {
    console.error('Login error:', error);
    return c.json({ error: 'Invalid request' }, 400);
  }
});

// Logout endpoint
authRoutes.post('/logout', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;
  
  // Invalidate session in KV
  await c.env.SESSIONS.delete(`session:${userId}`);
  
  return c.json({ success: true });
});

// Get current user
authRoutes.get('/me', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;
  
  try {
    // Get user from database
    const user = await c.env.DB.prepare(
      'SELECT id, username, email, trakt_username, avatar_url, created_at FROM users WHERE id = ?'
    ).bind(userId).first();
    
    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }
    
    return c.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

// OAuth redirect endpoints
authRoutes.get('/trakt/callback', async (c) => {
  const code = c.req.query('code');
  const state = c.req.query('state');
  
  if (!code) {
    return c.json({ error: 'Authorization code required' }, 400);
  }
  
  // Redirect to frontend with code
  const redirectUrl = `${c.env.FRONTEND_URL || 'http://localhost:3000'}/auth/callback?provider=trakt&code=${code}&state=${state}`;
  return c.redirect(redirectUrl);
});

authRoutes.get('/github/callback', async (c) => {
  const code = c.req.query('code');
  const state = c.req.query('state');
  
  if (!code) {
    return c.json({ error: 'Authorization code required' }, 400);
  }
  
  const redirectUrl = `${c.env.FRONTEND_URL || 'http://localhost:3000'}/auth/callback?provider=github&code=${code}&state=${state}`;
  return c.redirect(redirectUrl);
});

authRoutes.get('/discord/callback', async (c) => {
  const code = c.req.query('code');
  const state = c.req.query('state');
  
  if (!code) {
    return c.json({ error: 'Authorization code required' }, 400);
  }
  
  const redirectUrl = `${c.env.FRONTEND_URL || 'http://localhost:3000'}/auth/callback?provider=discord&code=${code}&state=${state}`;
  return c.redirect(redirectUrl);
});
