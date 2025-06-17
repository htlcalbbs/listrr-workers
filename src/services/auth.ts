import { z } from 'zod';
import type { Env } from '../index';

export interface AuthResult {
  success: boolean;
  token?: string;
  user?: any;
  error?: string;
}

export class AuthService {
  constructor(private env: Env) {}

  async exchangeCodeForToken(
    provider: 'trakt' | 'github' | 'discord', 
    code: string, 
    state?: string
  ): Promise<AuthResult> {
    try {
      switch (provider) {
        case 'trakt':
          return await this.handleTraktAuth(code);
        case 'github':
          return await this.handleGithubAuth(code);
        case 'discord':
          return await this.handleDiscordAuth(code);
        default:
          return { success: false, error: 'Unsupported provider' };
      }
    } catch (error) {
      console.error(`${provider} auth error:`, error);
      return { success: false, error: 'Authentication failed' };
    }
  }

  private async handleTraktAuth(code: string): Promise<AuthResult> {
    // Exchange code for access token
    const tokenResponse = await fetch('https://api.trakt.tv/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': this.env.TRAKT_CLIENT_ID,
      },
      body: JSON.stringify({
        code,
        client_id: this.env.TRAKT_CLIENT_ID,
        client_secret: this.env.TRAKT_CLIENT_SECRET,
        redirect_uri: 'https://your-domain.com/api/auth/trakt/callback',
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      return { success: false, error: 'Failed to exchange code for token' };
    }

    const tokenData = await tokenResponse.json() as any;

    // Get user info
    const userResponse = await fetch('https://api.trakt.tv/users/me', {
      headers: {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': this.env.TRAKT_CLIENT_ID,
        'Authorization': `Bearer ${tokenData.access_token}`,
      },
    });

    if (!userResponse.ok) {
      return { success: false, error: 'Failed to get user info' };
    }

    const userData = await userResponse.json() as any;    // Store or update user in database
    const user = await this.createOrUpdateUser({
      provider: 'trakt',
      providerId: userData.ids.slug,
      username: userData.username,
      email: userData.email,
      avatarUrl: userData.images?.avatar?.full,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      traktUsername: userData.username,
    });

    if (!user) {
      return { success: false, error: 'Failed to create or update user' };
    }

    // Generate JWT
    const token = await this.generateJWT(user.id as string);

    return {
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        traktUsername: user.traktUsername,
        avatarUrl: user.avatarUrl,
      },
    };
  }

  private async handleGithubAuth(code: string): Promise<AuthResult> {
    // Similar implementation for GitHub OAuth
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: this.env.GITHUB_CLIENT_ID,
        client_secret: this.env.GITHUB_CLIENT_SECRET,
        code,
      }),
    });

    const tokenData = await tokenResponse.json() as any;

    const userResponse = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `Bearer ${tokenData.access_token}`,
        'User-Agent': 'Listrr-App',
      },
    });

    const userData = await userResponse.json() as any;    const user = await this.createOrUpdateUser({
      provider: 'github',
      providerId: userData.id.toString(),
      username: userData.login,
      email: userData.email,
      avatarUrl: userData.avatar_url,
      accessToken: tokenData.access_token,
    });

    if (!user) {
      return { success: false, error: 'Failed to create or update user' };
    }

    const token = await this.generateJWT(user.id as string);

    return {
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatarUrl,
      },
    };
  }

  private async handleDiscordAuth(code: string): Promise<AuthResult> {
    // Similar implementation for Discord OAuth
    const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: this.env.DISCORD_CLIENT_ID,
        client_secret: this.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: 'https://your-domain.com/api/auth/discord/callback',
      }),
    });

    const tokenData = await tokenResponse.json() as any;

    const userResponse = await fetch('https://discord.com/api/users/@me', {
      headers: {
        'Authorization': `Bearer ${tokenData.access_token}`,
      },
    });

    const userData = await userResponse.json() as any;    const user = await this.createOrUpdateUser({
      provider: 'discord',
      providerId: userData.id,
      username: userData.username,
      email: userData.email,
      avatarUrl: userData.avatar ? `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png` : undefined,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
    });

    if (!user) {
      return { success: false, error: 'Failed to create or update user' };
    }

    const token = await this.generateJWT(user.id as string);

    return {
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatarUrl,
      },
    };
  }
  private async createOrUpdateUser(userData: {
    provider: string;
    providerId: string;
    username: string;
    email?: string;
    avatarUrl?: string;
    accessToken: string;
    refreshToken?: string;
    traktUsername?: string;
  }): Promise<any> {
    // Check if user exists
    const existingUser = await this.env.DB.prepare(
      'SELECT * FROM users WHERE provider = ? AND provider_id = ?'
    ).bind(userData.provider, userData.providerId).first();

    if (existingUser) {
      // Update existing user
      await this.env.DB.prepare(`
        UPDATE users SET 
          username = ?, 
          email = ?, 
          avatar_url = ?, 
          access_token = ?, 
          refresh_token = ?,
          trakt_username = ?,
          updated_at = datetime('now')
        WHERE id = ?
      `).bind(
        userData.username,
        userData.email,
        userData.avatarUrl,
        userData.accessToken,
        userData.refreshToken,
        userData.traktUsername,
        existingUser.id
      ).run();

      return existingUser;
    } else {
      // Create new user
      const result = await this.env.DB.prepare(`
        INSERT INTO users (
          provider, provider_id, username, email, avatar_url, 
          access_token, refresh_token, trakt_username, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      `).bind(
        userData.provider,
        userData.providerId,
        userData.username,
        userData.email,
        userData.avatarUrl,
        userData.accessToken,
        userData.refreshToken,
        userData.traktUsername
      ).run();

      const newUser = await this.env.DB.prepare(
        'SELECT * FROM users WHERE id = ?'
      ).bind(result.meta.last_row_id).first();

      return newUser;
    }
  }

  private async generateJWT(userId: string): Promise<string> {
    const payload = {
      sub: userId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60), // 24 hours
    };

    // This is a simplified JWT implementation
    // In production, use a proper JWT library like 'jose'
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payloadStr = btoa(JSON.stringify(payload));
    const signature = await this.createSignature(`${header}.${payloadStr}`, this.env.JWT_SECRET);
    
    return `${header}.${payloadStr}.${signature}`;
  }

  private async createSignature(data: string, secret: string): Promise<string> {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const dataBuffer = encoder.encode(data);
    
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    
    const signature = await crypto.subtle.sign('HMAC', key, dataBuffer);
    return btoa(String.fromCharCode(...new Uint8Array(signature)));
  }
}
