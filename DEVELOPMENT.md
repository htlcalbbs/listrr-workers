# Listrr Workers - Development Setup

## Quick Start Guide

### 1. Install Dependencies
```bash
npm install
```

### 2. Set up Cloudflare Resources

#### Create D1 Database
```bash
wrangler d1 create listrr-db
```
Copy the database ID and update `wrangler.toml`.

#### Create KV Namespaces
```bash
wrangler kv:namespace create "CACHE"
wrangler kv:namespace create "SESSIONS"
```
Copy the namespace IDs and update `wrangler.toml`.

#### Run Database Migrations
```bash
npm run db:migrate
```

### 3. Set up OAuth Applications

#### Trakt.tv
1. Go to https://trakt.tv/oauth/applications
2. Create a new application
3. Set redirect URI to: `https://your-domain.com/api/auth/trakt/callback`
4. Note the Client ID and Client Secret

#### GitHub
1. Go to https://github.com/settings/applications/new
2. Create a new OAuth app
3. Set redirect URI to: `https://your-domain.com/api/auth/github/callback`
4. Note the Client ID and Client Secret

#### Discord
1. Go to https://discord.com/developers/applications
2. Create a new application
3. Go to OAuth2 settings
4. Set redirect URI to: `https://your-domain.com/api/auth/discord/callback`
5. Note the Client ID and Client Secret

### 4. Configure Secrets
```bash
wrangler secret put TRAKT_CLIENT_ID
wrangler secret put TRAKT_CLIENT_SECRET
wrangler secret put GITHUB_CLIENT_ID
wrangler secret put GITHUB_CLIENT_SECRET
wrangler secret put DISCORD_CLIENT_ID
wrangler secret put DISCORD_CLIENT_SECRET
wrangler secret put JWT_SECRET
```

Generate a secure JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 5. Start Development Server
```bash
npm run dev
```

### 6. Test API Endpoints

#### Health Check
```bash
curl http://localhost:8787/health
```

#### Get Movie Genres
```bash
curl http://localhost:8787/api/trakt/genres/movies
```

#### Get Trending Movies
```bash
curl http://localhost:8787/api/trakt/trending/movies
```

## Environment Variables for Local Development

For local development, you can also use a `.env` file:

```env
TRAKT_CLIENT_ID=your_client_id
TRAKT_CLIENT_SECRET=your_client_secret
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
DISCORD_CLIENT_ID=your_discord_client_id
DISCORD_CLIENT_SECRET=your_discord_client_secret
JWT_SECRET=your_secure_jwt_secret
```

## Deployment

### Staging
```bash
npm run deploy:staging
```

### Production
```bash
npm run deploy:production
```

## Architecture Notes

- **Framework**: Hono (lightweight, fast web framework)
- **Database**: Cloudflare D1 (serverless SQLite)
- **Authentication**: JWT tokens with OAuth2 providers
- **Caching**: Cloudflare KV for sessions and API responses
- **Background Jobs**: Scheduled with Cron Triggers

## API Documentation

The API follows RESTful conventions:

- **Authentication**: Bearer token in Authorization header
- **Content-Type**: application/json
- **Error Responses**: Standard HTTP status codes with JSON error messages

## Troubleshooting

### Common Issues

1. **Database not found**: Run migrations with `npm run db:migrate`
2. **Secrets not set**: Use `wrangler secret put SECRET_NAME`
3. **CORS errors**: Check origin configuration in `src/index.ts`
4. **OAuth redirect errors**: Verify redirect URIs match exactly
