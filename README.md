# Listrr Workers

A Cloudflare Workers-based rewrite of Listrr, an automated Trakt.tv list management application. This version leverages modern serverless technologies to create and maintain movie/TV show lists based on user-defined filters.

## Features

- 🎬 **Automated List Management**: Create lists for movies and TV shows with custom filters
- 🔄 **Auto-Sync**: Lists update every 24 hours based on your filter criteria
- 🔐 **Multi-Provider Auth**: Login with Trakt.tv, GitHub, or Discord
- ⚡ **Serverless**: Built on Cloudflare Workers for global performance
- 🗃️ **Modern Stack**: TypeScript, Hono framework, D1 database, KV storage

## Architecture

- **Runtime**: Cloudflare Workers
- **Framework**: Hono (lightweight web framework)
- **Database**: Cloudflare D1 (serverless SQLite)
- **Storage**: Cloudflare KV (caching and sessions)
- **Authentication**: OAuth2 with JWT tokens

## Quick Start

### Prerequisites

- Node.js 18+
- Cloudflare account
- Wrangler CLI installed globally: `npm install -g wrangler`
- GitHub account (for automatic deployments)

### Setup

1. **Clone and install dependencies**:
   ```bash
   npm install
   ```

2. **Login to Cloudflare**:
   ```bash
   wrangler login
   ```

3. **Set up Cloudflare resources automatically**:
   ```bash
   npm run setup
   ```
   This will create D1 databases and KV namespaces for all environments.

4. **Update `wrangler.toml`** with the resource IDs from the setup output.

5. **Set up OAuth applications** (see GITHUB_SETUP_GUIDE.md for details):
   - Trakt.tv: https://trakt.tv/oauth/applications
   - GitHub: https://github.com/settings/applications/new
   - Discord: https://discord.com/developers/applications

6. **Configure secrets**:
   ```bash
   # Check secrets-example.txt for all commands
   wrangler secret put JWT_SECRET
   wrangler secret put TRAKT_CLIENT_ID
   wrangler secret put TRAKT_CLIENT_SECRET
   # ... continue for all secrets
   ```

7. **Run database migrations**:
   ```bash
   npm run db:migrate
   ```

8. **Start development server**:
   ```bash
   npm run dev
   ```

9. **Set up GitHub integration** (see GITHUB_SETUP_GUIDE.md):
   - Push code to GitHub
   - Connect Cloudflare Pages to your repository
   - Automatic deployments on every push!

## API Endpoints

### Authentication
- `POST /api/auth/login` - OAuth login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

### Lists
- `GET /api/lists` - Get user's lists
- `POST /api/lists` - Create new list
- `GET /api/lists/:id` - Get specific list
- `PUT /api/lists/:id` - Update list
- `DELETE /api/lists/:id` - Delete list
- `POST /api/lists/:id/sync` - Sync list with filters

### Trakt
- `GET /api/trakt/genres/movies` - Get movie genres
- `GET /api/trakt/genres/shows` - Get TV show genres
- `GET /api/trakt/trending/movies` - Get trending movies
- `GET /api/trakt/trending/shows` - Get trending shows
- `GET /api/trakt/search/movies?query=` - Search movies
- `GET /api/trakt/search/shows?query=` - Search shows

### User
- `GET /api/user/profile` - Get user profile
- `PUT /api/user/profile` - Update user profile
- `GET /api/user/lists` - Get user's lists with stats
- `DELETE /api/user/account` - Delete user account

## Development

### Scripts

- `npm run dev` - Start development server
- `npm run build` - Build TypeScript
- `npm run deploy` - Deploy to production
- `npm run deploy:staging` - Deploy to staging
- `npm test` - Run tests
- `npm run db:migrate` - Run database migrations locally
- `npm run db:migrate:remote` - Run database migrations on remote

### Environment Variables

| Variable | Description |
|----------|-------------|
| `TRAKT_CLIENT_ID` | Trakt.tv API client ID |
| `TRAKT_CLIENT_SECRET` | Trakt.tv API client secret |
| `GITHUB_CLIENT_ID` | GitHub OAuth client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth client secret |
| `DISCORD_CLIENT_ID` | Discord OAuth client ID |
| `DISCORD_CLIENT_SECRET` | Discord OAuth client secret |
| `JWT_SECRET` | Secret for JWT token signing |

## Database Schema

The application uses the following main tables:

- **users**: User accounts and OAuth information
- **lists**: User-created lists with filters
- **list_items**: Cached items in lists
- **activity_log**: User activity tracking
- **sync_jobs**: Background sync job status

## Filter System

Lists can be filtered by:

- **Genres**: Action, Comedy, Drama, etc.
- **Years**: Release year range
- **Ratings**: IMDB/Trakt rating range
- **Runtime**: Movie duration (for movies)
- **Languages**: Content language
- **Countries**: Country of origin
- **Networks**: TV network (for shows)
- **Certifications**: Content rating (PG, R, etc.)

## Deployment

### Production Deployment

1. **Set up secrets in production**:
   ```bash
   wrangler secret put TRAKT_CLIENT_ID --env production
   wrangler secret put TRAKT_CLIENT_SECRET --env production
   # ... repeat for all secrets
   ```

2. **Deploy**:
   ```bash
   npm run deploy:production
   ```

### Staging Deployment

```bash
npm run deploy:staging
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Original Project

This is a rewrite of the original [Listrr](https://github.com/TheUltimateC0der/Listrr) project, adapted for Cloudflare Workers.
