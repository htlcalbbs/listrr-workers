import { Hono } from 'hono';
import { z } from 'zod';
import type { Env } from '../index';
import { jwtAuth } from '../middleware/auth';

export const userRoutes = new Hono<{ Bindings: Env }>();

const updateUserSchema = z.object({
  username: z.string().min(1).max(50).optional(),
  email: z.string().email().optional(),
});

// Get user profile
userRoutes.get('/profile', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    const user = await c.env.DB.prepare(`
      SELECT 
        id, username, email, avatar_url, trakt_username,
        provider, created_at, updated_at
      FROM users 
      WHERE id = ?
    `).bind(userId).first();

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    return c.json({ user });
  } catch (error) {
    console.error('Get user profile error:', error);
    return c.json({ error: 'Failed to fetch user profile' }, 500);
  }
});

// Update user profile
userRoutes.put('/profile', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    const body = await c.req.json();
    const data = updateUserSchema.parse(body);

    const updateFields = [];
    const values = [];

    if (data.username) {
      updateFields.push('username = ?');
      values.push(data.username);
    }
    if (data.email) {
      updateFields.push('email = ?');
      values.push(data.email);
    }

    if (updateFields.length === 0) {
      return c.json({ error: 'No fields to update' }, 400);
    }

    updateFields.push('updated_at = datetime(\'now\')');
    values.push(userId);

    await c.env.DB.prepare(`
      UPDATE users SET ${updateFields.join(', ')}
      WHERE id = ?
    `).bind(...values).run();

    const updatedUser = await c.env.DB.prepare(`
      SELECT 
        id, username, email, avatar_url, trakt_username,
        provider, created_at, updated_at
      FROM users 
      WHERE id = ?
    `).bind(userId).first();

    return c.json({ user: updatedUser });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Update user profile error:', error);
    return c.json({ error: 'Failed to update user profile' }, 500);
  }
});

// Get user's lists with stats
userRoutes.get('/lists', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    const lists = await c.env.DB.prepare(`
      SELECT 
        id, name, description, type, is_public, item_count,
        created_at, updated_at, last_sync_at
      FROM lists 
      WHERE user_id = ? 
      ORDER BY created_at DESC
    `).bind(userId).all();

    // Get total stats
    const stats = await c.env.DB.prepare(`
      SELECT 
        COUNT(*) as total_lists,
        SUM(CASE WHEN type = 'movies' THEN 1 ELSE 0 END) as movie_lists,
        SUM(CASE WHEN type = 'shows' THEN 1 ELSE 0 END) as show_lists,
        SUM(item_count) as total_items
      FROM lists 
      WHERE user_id = ?
    `).bind(userId).first();

    return c.json({ 
      lists: lists.results,
      stats 
    });
  } catch (error) {
    console.error('Get user lists error:', error);
    return c.json({ error: 'Failed to fetch user lists' }, 500);
  }
});

// Delete user account
userRoutes.delete('/account', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    // Get user's lists to delete from Trakt
    const lists = await c.env.DB.prepare(
      'SELECT trakt_list_id FROM lists WHERE user_id = ?'
    ).bind(userId).all();

    // Get user's access token
    const user = await c.env.DB.prepare(
      'SELECT access_token FROM users WHERE id = ?'
    ).bind(userId).first();

    // Delete lists from Trakt if possible
    if (user && user.access_token && lists.results) {
      for (const list of lists.results as any[]) {
        try {
          await fetch(`https://api.trakt.tv/users/me/lists/${list.trakt_list_id}`, {
            method: 'DELETE',
            headers: {
              'trakt-api-version': '2',
              'trakt-api-key': c.env.TRAKT_CLIENT_ID,
              'Authorization': `Bearer ${user.access_token}`,
            },
          });
        } catch (error) {
          console.error('Failed to delete Trakt list:', error);
          // Continue with deletion even if Trakt deletion fails
        }
      }
    }

    // Delete user's lists from database
    await c.env.DB.prepare(
      'DELETE FROM lists WHERE user_id = ?'
    ).bind(userId).run();

    // Delete user from database
    await c.env.DB.prepare(
      'DELETE FROM users WHERE id = ?'
    ).bind(userId).run();

    // Clear session
    await c.env.SESSIONS.delete(`session:${userId}`);

    return c.json({ success: true, message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete user account error:', error);
    return c.json({ error: 'Failed to delete account' }, 500);
  }
});

// Get user's activity/history
userRoutes.get('/activity', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;
  const limit = Number(c.req.query('limit') || 10);
  const offset = Number(c.req.query('offset') || 0);

  try {
    // This would require an activity log table in a real implementation
    // For now, return recent list updates
    const activity = await c.env.DB.prepare(`
      SELECT 
        'list_updated' as type,
        name as title,
        'Updated list: ' || name as description,
        updated_at as timestamp
      FROM lists 
      WHERE user_id = ? 
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?
    `).bind(userId, limit, offset).all();

    return c.json({ activity: activity.results });
  } catch (error) {
    console.error('Get user activity error:', error);
    return c.json({ error: 'Failed to fetch user activity' }, 500);
  }
});
