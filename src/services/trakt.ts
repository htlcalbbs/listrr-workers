import type { Env } from '../index';

export interface TraktList {
  name: string;
  description: string;
  privacy: 'public' | 'private';
}

export interface TraktResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface SyncResult {
  success: boolean;
  itemCount?: number;
  error?: string;
}

export class TraktService {
  private baseUrl = 'https://api.trakt.tv';
  
  constructor(private env: Env) {}

  async createList(accessToken: string, listData: TraktList): Promise<TraktResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/users/me/lists`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'trakt-api-version': '2',
          'trakt-api-key': this.env.TRAKT_CLIENT_ID,
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify(listData),
      });

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }

      const data = await response.json();
      return { success: true, data };
    } catch (error) {
      console.error('Create Trakt list error:', error);
      return { success: false, error: 'Failed to create list' };
    }
  }

  async deleteList(accessToken: string, listId: string): Promise<TraktResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/users/me/lists/${listId}`, {
        method: 'DELETE',
        headers: {
          'trakt-api-version': '2',
          'trakt-api-key': this.env.TRAKT_CLIENT_ID,
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }

      return { success: true };
    } catch (error) {
      console.error('Delete Trakt list error:', error);
      return { success: false, error: 'Failed to delete list' };
    }
  }

  async syncList(
    accessToken: string, 
    listId: string, 
    type: 'movies' | 'shows', 
    filters: any
  ): Promise<SyncResult> {
    try {
      // Get current items from trending/popular based on filters
      const items = await this.getFilteredItems(type, filters);
      
      if (!items.success) {
        return { success: false, error: items.error };
      }

      // Clear the list first
      await this.clearList(accessToken, listId);

      // Add new items
      const addResult = await this.addItemsToList(accessToken, listId, items.data);
      
      if (!addResult.success) {
        return { success: false, error: addResult.error };
      }

      return { 
        success: true, 
        itemCount: items.data ? items.data.length : 0 
      };
    } catch (error) {
      console.error('Sync list error:', error);
      return { success: false, error: 'Failed to sync list' };
    }
  }

  private async getFilteredItems(type: 'movies' | 'shows', filters: any): Promise<TraktResponse> {
    try {
      // This is a simplified implementation
      // In a real app, you'd implement complex filtering logic
      
      const endpoint = type === 'movies' ? '/movies/trending' : '/shows/trending';
      
      const response = await fetch(`${this.baseUrl}${endpoint}?extended=full&limit=100`, {
        headers: {
          'Content-Type': 'application/json',
          'trakt-api-version': '2',
          'trakt-api-key': this.env.TRAKT_CLIENT_ID,
        },
      });

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }      let items = await response.json() as any[];

      // Apply filters
      items = this.applyFilters(items, filters, type);

      return { success: true, data: items };
    } catch (error) {
      console.error('Get filtered items error:', error);
      return { success: false, error: 'Failed to get items' };
    }
  }

  private applyFilters(items: any[], filters: any, type: 'movies' | 'shows'): any[] {
    return items.filter(item => {
      const content = item[type.slice(0, -1)]; // 'movie' or 'show'
      
      // Year filter
      if (filters.years) {
        const year = content.year;
        if (filters.years.min && year < filters.years.min) return false;
        if (filters.years.max && year > filters.years.max) return false;
      }

      // Rating filter
      if (filters.ratings) {
        const rating = content.rating;
        if (filters.ratings.min && rating < filters.ratings.min) return false;
        if (filters.ratings.max && rating > filters.ratings.max) return false;
      }

      // Runtime filter (for movies)
      if (type === 'movies' && filters.runtime) {
        const runtime = content.runtime;
        if (filters.runtime.min && runtime < filters.runtime.min) return false;
        if (filters.runtime.max && runtime > filters.runtime.max) return false;
      }

      // Genre filter
      if (filters.genres && filters.genres.length > 0) {
        const hasGenre = filters.genres.some((genre: string) => 
          content.genres && content.genres.includes(genre)
        );
        if (!hasGenre) return false;
      }

      // Language filter
      if (filters.languages && filters.languages.length > 0) {
        const language = content.language;
        if (!filters.languages.includes(language)) return false;
      }

      // Country filter
      if (filters.countries && filters.countries.length > 0) {
        const country = content.country;
        if (!filters.countries.includes(country)) return false;
      }

      return true;
    });
  }

  private async clearList(accessToken: string, listId: string): Promise<TraktResponse> {
    try {
      // Get current items
      const response = await fetch(`${this.baseUrl}/users/me/lists/${listId}/items`, {
        headers: {
          'trakt-api-version': '2',
          'trakt-api-key': this.env.TRAKT_CLIENT_ID,
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }      const items = await response.json() as any[];

      if (items.length === 0) {
        return { success: true };
      }

      // Remove all items
      const removeResponse = await fetch(`${this.baseUrl}/users/me/lists/${listId}/items/remove`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'trakt-api-version': '2',
          'trakt-api-key': this.env.TRAKT_CLIENT_ID,
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          movies: items.filter((item: any) => item.type === 'movie').map((item: any) => ({ ids: item.movie.ids })),
          shows: items.filter((item: any) => item.type === 'show').map((item: any) => ({ ids: item.show.ids })),
        }),
      });

      if (!removeResponse.ok) {
        return { success: false, error: `HTTP ${removeResponse.status}` };
      }

      return { success: true };
    } catch (error) {
      console.error('Clear list error:', error);
      return { success: false, error: 'Failed to clear list' };
    }
  }

  private async addItemsToList(accessToken: string, listId: string, items: any[]): Promise<TraktResponse> {
    try {
      if (items.length === 0) {
        return { success: true };
      }

      const movies = items.filter(item => item.movie).map(item => ({ ids: item.movie.ids }));
      const shows = items.filter(item => item.show).map(item => ({ ids: item.show.ids }));

      const response = await fetch(`${this.baseUrl}/users/me/lists/${listId}/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'trakt-api-version': '2',
          'trakt-api-key': this.env.TRAKT_CLIENT_ID,
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          movies,
          shows,
        }),
      });

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }

      return { success: true };
    } catch (error) {
      console.error('Add items to list error:', error);
      return { success: false, error: 'Failed to add items to list' };
    }
  }
  async getMovieGenres(): Promise<string[]> {
    try {
      const response = await fetch(`${this.baseUrl}/genres/movies`, {
        headers: {
          'trakt-api-version': '2',
          'trakt-api-key': this.env.TRAKT_CLIENT_ID,
        },
      });

      if (!response.ok) {
        return [];
      }

      const genres = await response.json() as any[];
      return genres.map((genre: any) => genre.name);
    } catch (error) {
      console.error('Get movie genres error:', error);
      return [];
    }
  }
  async getShowGenres(): Promise<string[]> {
    try {
      const response = await fetch(`${this.baseUrl}/genres/shows`, {
        headers: {
          'trakt-api-version': '2',
          'trakt-api-key': this.env.TRAKT_CLIENT_ID,
        },
      });

      if (!response.ok) {
        return [];
      }

      const genres = await response.json() as any[];
      return genres.map((genre: any) => genre.name);
    } catch (error) {
      console.error('Get show genres error:', error);
      return [];
    }
  }
}
