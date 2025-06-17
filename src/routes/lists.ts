import { Hono } from 'hono';
import { z } from 'zod';
import type { Env } from '../index';
import { TraktService } from '../services/trakt';
import { jwtAuth } from '../middleware/auth';

export const listRoutes = new Hono<{ Bindings: Env }>();

const createListSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  type: z.enum(['movies', 'shows']),
  filters: z.object({
    genres: z.array(z.string()).optional(),
    years: z.object({
      min: z.number().optional(),
      max: z.number().optional(),
    }).optional(),
    ratings: z.object({
      min: z.number().min(0).max(10).optional(),
      max: z.number().min(0).max(10).optional(),
    }).optional(),
    runtime: z.object({
      min: z.number().optional(),
      max: z.number().optional(),
    }).optional(),
    languages: z.array(z.string()).optional(),
    countries: z.array(z.string()).optional(),
    networks: z.array(z.string()).optional(), // For shows
    certifications: z.array(z.string()).optional(),
  }),
  isPublic: z.boolean().default(false),
});

// Get all lists for authenticated user
listRoutes.get('/', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    const lists = await c.env.DB.prepare(`
      SELECT 
        id, name, description, type, filters, is_public, 
        trakt_list_id, item_count, created_at, updated_at,
        last_sync_at
      FROM lists 
      WHERE user_id = ? 
      ORDER BY created_at DESC
    `).bind(userId).all();

    return c.json({ lists: lists.results });
  } catch (error) {
    console.error('Get lists error:', error);
    return c.json({ error: 'Failed to fetch lists' }, 500);
  }
});

// Get specific list
listRoutes.get('/:id', jwtAuth, async (c) => {
  const listId = c.req.param('id');
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    const list = await c.env.DB.prepare(`
      SELECT 
        id, name, description, type, filters, is_public, 
        trakt_list_id, item_count, created_at, updated_at,
        last_sync_at
      FROM lists 
      WHERE id = ? AND user_id = ?
    `).bind(listId, userId).first();

    if (!list) {
      return c.json({ error: 'List not found' }, 404);
    }

    // Parse filters JSON
    const listData = {
      ...list,
      filters: JSON.parse(list.filters as string),
    };

    return c.json({ list: listData });
  } catch (error) {
    console.error('Get list error:', error);
    return c.json({ error: 'Failed to fetch list' }, 500);
  }
});

// Create new list
listRoutes.post('/', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    const body = await c.req.json();
    const data = createListSchema.parse(body);

    // Create list in Trakt first
    const traktService = new TraktService(c.env);
    const user = await c.env.DB.prepare(
      'SELECT access_token FROM users WHERE id = ?'
    ).bind(userId).first();

    if (!user || !user.access_token) {
      return c.json({ error: 'User not authenticated with Trakt' }, 401);
    }

    const traktList = await traktService.createList(
      user.access_token as string,
      {
        name: data.name,
        description: data.description || '',
        privacy: data.isPublic ? 'public' : 'private',
      }
    );

    if (!traktList.success) {
      return c.json({ error: 'Failed to create Trakt list' }, 500);
    }

    // Store list in database
    const result = await c.env.DB.prepare(`
      INSERT INTO lists (
        user_id, name, description, type, filters, is_public,
        trakt_list_id, item_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, datetime('now'), datetime('now'))
    `).bind(
      userId,
      data.name,
      data.description || null,
      data.type,
      JSON.stringify(data.filters),
      data.isPublic,
      traktList.data.ids.trakt
    ).run();

    const newList = await c.env.DB.prepare(
      'SELECT * FROM lists WHERE id = ?'
    ).bind(result.meta.last_row_id).first();

    return c.json({ list: newList }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Create list error:', error);
    return c.json({ error: 'Failed to create list' }, 500);
  }
});

// Update list
listRoutes.put('/:id', jwtAuth, async (c) => {
  const listId = c.req.param('id');
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    const body = await c.req.json();
    const data = createListSchema.partial().parse(body);

    // Check if list exists and belongs to user
    const existingList = await c.env.DB.prepare(
      'SELECT * FROM lists WHERE id = ? AND user_id = ?'
    ).bind(listId, userId).first();

    if (!existingList) {
      return c.json({ error: 'List not found' }, 404);
    }

    // Update in database
    const updateFields = [];
    const values = [];

    if (data.name) {
      updateFields.push('name = ?');
      values.push(data.name);
    }
    if (data.description !== undefined) {
      updateFields.push('description = ?');
      values.push(data.description);
    }
    if (data.filters) {
      updateFields.push('filters = ?');
      values.push(JSON.stringify(data.filters));
    }
    if (data.isPublic !== undefined) {
      updateFields.push('is_public = ?');
      values.push(data.isPublic);
    }

    updateFields.push('updated_at = datetime(\'now\')');
    values.push(listId, userId);

    await c.env.DB.prepare(`
      UPDATE lists SET ${updateFields.join(', ')}
      WHERE id = ? AND user_id = ?
    `).bind(...values).run();

    const updatedList = await c.env.DB.prepare(
      'SELECT * FROM lists WHERE id = ?'
    ).bind(listId).first();

    return c.json({ list: updatedList });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid input', details: error.errors }, 400);
    }
    console.error('Update list error:', error);
    return c.json({ error: 'Failed to update list' }, 500);
  }
});

// Delete list
listRoutes.delete('/:id', jwtAuth, async (c) => {
  const listId = c.req.param('id');
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    // Check if list exists and belongs to user
    const existingList = await c.env.DB.prepare(
      'SELECT trakt_list_id FROM lists WHERE id = ? AND user_id = ?'
    ).bind(listId, userId).first();

    if (!existingList) {
      return c.json({ error: 'List not found' }, 404);
    }

    // Delete from Trakt
    const traktService = new TraktService(c.env);
    const user = await c.env.DB.prepare(
      'SELECT access_token FROM users WHERE id = ?'
    ).bind(userId).first();

    if (user && user.access_token) {
      await traktService.deleteList(
        user.access_token as string,
        existingList.trakt_list_id as string
      );
    }

    // Delete from database
    await c.env.DB.prepare(
      'DELETE FROM lists WHERE id = ? AND user_id = ?'
    ).bind(listId, userId).run();

    return c.json({ success: true });
  } catch (error) {
    console.error('Delete list error:', error);
    return c.json({ error: 'Failed to delete list' }, 500);
  }
});

// Sync list with current filters
listRoutes.post('/:id/sync', jwtAuth, async (c) => {
  const listId = c.req.param('id');
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    // Get list details
    const list = await c.env.DB.prepare(`
      SELECT l.*, u.access_token
      FROM lists l
      JOIN users u ON l.user_id = u.id
      WHERE l.id = ? AND l.user_id = ?
    `).bind(listId, userId).first();

    if (!list) {
      return c.json({ error: 'List not found' }, 404);
    }

    if (!list.access_token) {
      return c.json({ error: 'User not authenticated with Trakt' }, 401);
    }

    // Sync the list
    const traktService = new TraktService(c.env);
    const syncResult = await traktService.syncList(
      list.access_token as string,
      list.trakt_list_id as string,
      list.type as 'movies' | 'shows',
      JSON.parse(list.filters as string)
    );

    if (syncResult.success) {
      // Update last sync time and item count
      await c.env.DB.prepare(`
        UPDATE lists 
        SET last_sync_at = datetime('now'), item_count = ?
        WHERE id = ?
      `).bind(syncResult.itemCount, listId).run();

      return c.json({ 
        success: true, 
        itemCount: syncResult.itemCount,
        message: 'List synced successfully' 
      });
    } else {
      return c.json({ error: syncResult.error }, 500);
    }
  } catch (error) {
    console.error('Sync list error:', error);
    return c.json({ error: 'Failed to sync list' }, 500);
  }
});
