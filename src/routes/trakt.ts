import { Hono } from 'hono';
import type { Env } from '../index';
import { TraktService } from '../services/trakt';
import { jwtAuth } from '../middleware/auth';

export const traktRoutes = new Hono<{ Bindings: Env }>();

// Get movie genres
traktRoutes.get('/genres/movies', async (c) => {
  try {
    const traktService = new TraktService(c.env);
    const genres = await traktService.getMovieGenres();
    return c.json({ genres });
  } catch (error) {
    console.error('Get movie genres error:', error);
    return c.json({ error: 'Failed to fetch movie genres' }, 500);
  }
});

// Get show genres
traktRoutes.get('/genres/shows', async (c) => {
  try {
    const traktService = new TraktService(c.env);
    const genres = await traktService.getShowGenres();
    return c.json({ genres });
  } catch (error) {
    console.error('Get show genres error:', error);
    return c.json({ error: 'Failed to fetch show genres' }, 500);
  }
});

// Get trending movies
traktRoutes.get('/trending/movies', async (c) => {
  try {
    const response = await fetch('https://api.trakt.tv/movies/trending?extended=full&limit=20', {
      headers: {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': c.env.TRAKT_CLIENT_ID,
      },
    });

    if (!response.ok) {
      return c.json({ error: 'Failed to fetch trending movies' }, 500);
    }

    const movies = await response.json();
    return c.json({ movies });
  } catch (error) {
    console.error('Get trending movies error:', error);
    return c.json({ error: 'Failed to fetch trending movies' }, 500);
  }
});

// Get trending shows
traktRoutes.get('/trending/shows', async (c) => {
  try {
    const response = await fetch('https://api.trakt.tv/shows/trending?extended=full&limit=20', {
      headers: {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': c.env.TRAKT_CLIENT_ID,
      },
    });

    if (!response.ok) {
      return c.json({ error: 'Failed to fetch trending shows' }, 500);
    }

    const shows = await response.json();
    return c.json({ shows });
  } catch (error) {
    console.error('Get trending shows error:', error);
    return c.json({ error: 'Failed to fetch trending shows' }, 500);
  }
});

// Search movies
traktRoutes.get('/search/movies', async (c) => {
  const query = c.req.query('query');
  
  if (!query) {
    return c.json({ error: 'Query parameter required' }, 400);
  }

  try {
    const response = await fetch(`https://api.trakt.tv/search/movie?query=${encodeURIComponent(query)}&extended=full`, {
      headers: {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': c.env.TRAKT_CLIENT_ID,
      },
    });

    if (!response.ok) {
      return c.json({ error: 'Failed to search movies' }, 500);
    }

    const results = await response.json();
    return c.json({ results });
  } catch (error) {
    console.error('Search movies error:', error);
    return c.json({ error: 'Failed to search movies' }, 500);
  }
});

// Search shows
traktRoutes.get('/search/shows', async (c) => {
  const query = c.req.query('query');
  
  if (!query) {
    return c.json({ error: 'Query parameter required' }, 400);
  }

  try {
    const response = await fetch(`https://api.trakt.tv/search/show?query=${encodeURIComponent(query)}&extended=full`, {
      headers: {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': c.env.TRAKT_CLIENT_ID,
      },
    });

    if (!response.ok) {
      return c.json({ error: 'Failed to search shows' }, 500);
    }

    const results = await response.json();
    return c.json({ results });
  } catch (error) {
    console.error('Search shows error:', error);
    return c.json({ error: 'Failed to search shows' }, 500);
  }
});

// Get user stats (requires authentication)
traktRoutes.get('/stats', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const userId = payload.sub;

  try {
    // Get user's Trakt access token
    const user = await c.env.DB.prepare(
      'SELECT access_token FROM users WHERE id = ?'
    ).bind(userId).first();

    if (!user || !user.access_token) {
      return c.json({ error: 'User not authenticated with Trakt' }, 401);
    }

    const response = await fetch('https://api.trakt.tv/users/me/stats', {
      headers: {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': c.env.TRAKT_CLIENT_ID,
        'Authorization': `Bearer ${user.access_token}`,
      },
    });

    if (!response.ok) {
      return c.json({ error: 'Failed to fetch user stats' }, 500);
    }

    const stats = await response.json();
    return c.json({ stats });
  } catch (error) {
    console.error('Get user stats error:', error);
    return c.json({ error: 'Failed to fetch user stats' }, 500);
  }
});
