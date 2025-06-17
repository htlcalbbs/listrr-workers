<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

# Listrr Workers - Copilot Instructions

## Project Overview
This is a Cloudflare Workers-based rewrite of Listrr, an automated Trakt.tv list management application. The app creates and maintains movie/TV show lists based on user-defined filters.

## Technology Stack
- **Runtime**: Cloudflare Workers with TypeScript
- **Framework**: Hono (lightweight web framework)
- **Database**: Cloudflare D1 (SQLite-based serverless database)
- **Storage**: Cloudflare KV (for caching and sessions)
- **Authentication**: OAuth2 (Trakt.tv, GitHub, Discord)
- **API**: Trakt.tv API for movie/show data

## Key Features
- User authentication via multiple OAuth providers
- Create filtered lists for movies and TV shows
- Automatic list synchronization with Trakt.tv
- Background job processing for list updates
- RESTful API endpoints

## Code Style & Patterns
- Use TypeScript with strict typing
- Follow REST API conventions
- Use Zod for input validation
- Implement proper error handling and logging
- Use middleware for authentication (JWT)
- Follow Cloudflare Workers best practices

## Important APIs & Services
- **Trakt.tv API**: Main data source for movies/shows
- **Cloudflare D1**: Database operations
- **Cloudflare KV**: Caching and session storage
- **JWT**: Token-based authentication

## Development Guidelines
- Always validate input with Zod schemas
- Handle errors gracefully with proper HTTP status codes
- Use environment variables for sensitive configuration
- Implement proper CORS for frontend integration
- Use async/await for all database and API operations

## File Structure
- `src/index.ts`: Main application entry point
- `src/routes/`: API route handlers
- `src/services/`: Business logic and external API integrations
- `migrations/`: Database migration files
- `wrangler.toml`: Cloudflare Workers configuration
