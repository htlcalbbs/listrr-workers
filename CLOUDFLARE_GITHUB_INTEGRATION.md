# Cloudflare GitHub Integration Setup

This guide will help you set up automatic deployments from GitHub to Cloudflare Workers using Cloudflare Pages' GitHub integration.

## Overview

Cloudflare Pages provides seamless GitHub integration that automatically:
- Detects changes to your repository
- Builds your Workers application
- Deploys to production and preview environments
- Supports branch-based deployments

## Setup Steps

### 1. Prepare Your Repository

First, ensure your repository is ready:

```bash
# Initialize git if not already done
git init

# Add all files
git add .

# Initial commit
git commit -m "Initial Listrr Workers implementation"

# Add your GitHub remote
git remote add origin https://github.com/yourusername/listrr-workers.git

# Push to GitHub
git push -u origin main
```

### 2. Configure Cloudflare Pages

1. **Login to Cloudflare Dashboard**
   - Go to https://dash.cloudflare.com
   - Navigate to "Workers & Pages"

2. **Create a New Pages Project**
   - Click "Create application"
   - Select "Pages" tab
   - Click "Connect to Git"

3. **Connect GitHub Repository**
   - Authorize Cloudflare to access your GitHub account
   - Select your `listrr-workers` repository
   - Choose the branch to deploy from (usually `main`)

### 3. Configure Build Settings

In the Cloudflare Pages setup, configure:

**Framework preset:** None (Custom)
**Build command:** `npm run build && npm run deploy`
**Build output directory:** `dist` (not used for Workers, but required)
**Root directory:** `/` (or leave empty)

**Environment Variables:**
Set these in the Cloudflare Pages dashboard:
- `NODE_VERSION`: `18` or `20`
- Any build-time environment variables

### 4. Configure Production Build

Update your `package.json` scripts for Pages deployment:

```json
{
  "scripts": {
    "build": "tsc",
    "deploy": "wrangler deploy",
    "deploy:staging": "wrangler deploy --env staging",
    "deploy:production": "wrangler deploy --env production",
    "pages:build": "npm run build",
    "pages:deploy": "wrangler deploy --env production"
  }
}
```

### 5. Setup Wrangler Configuration for Pages

Create a `wrangler.toml` configuration that works with Pages:

```toml
name = "listrr-workers"
main = "src/index.ts"
compatibility_date = "2024-06-17"
compatibility_flags = ["nodejs_compat"]

# Production environment (deployed via Pages)
[env.production]
name = "listrr-workers"
vars = { ENVIRONMENT = "production" }

# Staging environment (for manual deploys)
[env.staging]
name = "listrr-workers-staging"
vars = { ENVIRONMENT = "staging" }

# Development environment
vars = { ENVIRONMENT = "development" }

# Database configuration
[[d1_databases]]
binding = "DB"
database_name = "listrr-db"
database_id = "your-database-id-here"

# KV storage
[[kv_namespaces]]
binding = "CACHE"
id = "your-cache-kv-id-here"

[[kv_namespaces]]
binding = "SESSIONS"
id = "your-sessions-kv-id-here"
```

### 6. Setup GitHub Actions (Alternative Method)

If you prefer GitHub Actions over Pages, create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Cloudflare Workers

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    name: Deploy
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build project
        run: npm run build
      
      - name: Deploy to Cloudflare Workers
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          environment: ${{ github.ref == 'refs/heads/main' && 'production' || 'staging' }}
```

### 7. Configure Secrets and Environment Variables

In your Cloudflare dashboard or GitHub repository settings, configure:

**Cloudflare Secrets (via Dashboard or CLI):**
```bash
wrangler secret put TRAKT_CLIENT_ID --env production
wrangler secret put TRAKT_CLIENT_SECRET --env production
wrangler secret put GITHUB_CLIENT_ID --env production
wrangler secret put GITHUB_CLIENT_SECRET --env production
wrangler secret put DISCORD_CLIENT_ID --env production
wrangler secret put DISCORD_CLIENT_SECRET --env production
wrangler secret put JWT_SECRET --env production
```

**GitHub Secrets (for GitHub Actions):**
- `CLOUDFLARE_API_TOKEN`: Your Cloudflare API token

### 8. Environment-Specific Configuration

Create environment-specific configurations:

**Production (`wrangler.toml`):**
```toml
[env.production]
name = "listrr-workers"
vars = { ENVIRONMENT = "production" }

[[env.production.d1_databases]]
binding = "DB"
database_name = "listrr-db-prod"
database_id = "your-prod-database-id"

[[env.production.kv_namespaces]]
binding = "CACHE"
id = "your-prod-cache-kv-id"

[[env.production.kv_namespaces]]
binding = "SESSIONS"
id = "your-prod-sessions-kv-id"
```

**Staging:**
```toml
[env.staging]
name = "listrr-workers-staging"
vars = { ENVIRONMENT = "staging" }

[[env.staging.d1_databases]]
binding = "DB"
database_name = "listrr-db-staging"
database_id = "your-staging-database-id"
```

## Deployment Workflow

### Automatic Deployments
1. **Push to `main` branch** → Deploys to production
2. **Push to other branches** → Creates preview deployments
3. **Pull requests** → Creates preview deployments with unique URLs

### Manual Deployments
```bash
# Deploy to staging
npm run deploy:staging

# Deploy to production
npm run deploy:production
```

## Branch Strategy

**Recommended Git workflow:**
- `main` branch → Production deployments
- `develop` branch → Staging deployments
- Feature branches → Preview deployments

## Monitoring and Rollbacks

### View Deployments
- Go to Cloudflare Dashboard → Workers & Pages
- View deployment history and logs
- Access preview URLs for testing

### Quick Rollback
- In Cloudflare Dashboard, select a previous deployment
- Click "Rollback to this deployment"

## Custom Domain Setup

1. **Add Custom Domain** in Cloudflare Pages
2. **Configure DNS** to point to Cloudflare
3. **SSL/TLS** is automatically configured

Example:
- Production: `https://listrr.yourdomain.com`
- Staging: `https://staging.listrr.yourdomain.com`

## Troubleshooting

### Common Issues
1. **Build failures**: Check build logs in Cloudflare Dashboard
2. **Missing secrets**: Ensure all required secrets are set
3. **Database not found**: Verify D1 database bindings
4. **CORS issues**: Update allowed origins for production domain

### Debug Commands
```bash
# Test local build
npm run build

# Check wrangler configuration
wrangler whoami

# Validate wrangler.toml
wrangler dev --dry-run
```

This setup provides a complete CI/CD pipeline with automatic deployments, preview environments, and production-ready configuration!
