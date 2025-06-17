# Step-by-Step GitHub Integration Setup

This guide will walk you through setting up automatic deployments from GitHub to Cloudflare Workers.

## Method 1: Cloudflare Pages Integration (Recommended)

### Step 1: Push Your Code to GitHub

```bash
# Navigate to your project directory
cd c:\Users\gwpservice\OneDrive - IsBlank\projects\listrr\listrr-develop\Listr.new

# Initialize git (if not already done)
git init

# Add all files
git add .

# Commit
git commit -m "Initial Listrr Workers implementation with Cloudflare integration"

# Create a new repository on GitHub first, then:
git remote add origin https://github.com/yourusername/listrr-workers.git
git branch -M main
git push -u origin main
```

### Step 2: Connect Cloudflare Pages to GitHub

1. **Go to Cloudflare Dashboard**
   - Visit https://dash.cloudflare.com
   - Click on "Workers & Pages" in the sidebar

2. **Create Pages Application**
   - Click "Create application"
   - Select "Pages" tab
   - Click "Connect to Git"

3. **Authorize GitHub**
   - Grant Cloudflare access to your GitHub account
   - Select your repository: `listrr-workers`

4. **Configure Build Settings**
   ```
   Framework preset: None
   Build command: npm run pages:build
   Build output directory: / (leave empty for Workers)
   Root directory: / (leave empty)
   ```

5. **Set Environment Variables**
   - `NODE_VERSION`: `20`
   - `ENVIRONMENT`: `production`

### Step 3: Configure Production Environment

In the Cloudflare Dashboard, set up your production resources:

```bash
# Create production D1 database
wrangler d1 create listrr-db-prod

# Create production KV namespaces
wrangler kv:namespace create "CACHE" --env production
wrangler kv:namespace create "SESSIONS" --env production
```

Update your `wrangler.toml` with the production IDs:

```toml
[env.production]
name = "listrr-workers"
vars = { ENVIRONMENT = "production" }

[[env.production.d1_databases]]
binding = "DB"
database_name = "listrr-db-prod"
database_id = "YOUR_PROD_DB_ID_HERE"

[[env.production.kv_namespaces]]
binding = "CACHE"
id = "YOUR_PROD_CACHE_KV_ID_HERE"

[[env.production.kv_namespaces]]
binding = "SESSIONS"
id = "YOUR_PROD_SESSIONS_KV_ID_HERE"
```

### Step 4: Set Production Secrets

```bash
# Set all production secrets
wrangler secret put TRAKT_CLIENT_ID --env production
wrangler secret put TRAKT_CLIENT_SECRET --env production
wrangler secret put GITHUB_CLIENT_ID --env production
wrangler secret put GITHUB_CLIENT_SECRET --env production
wrangler secret put DISCORD_CLIENT_ID --env production
wrangler secret put DISCORD_CLIENT_SECRET --env production

# Generate and set JWT secret
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
wrangler secret put JWT_SECRET --env production
```

### Step 5: Run Database Migrations

```bash
# Run migrations on production database
wrangler d1 migrations apply listrr-db-prod --env production
```

## Method 2: GitHub Actions (Alternative)

If you prefer GitHub Actions, follow these steps:

### Step 1: Get Cloudflare API Credentials

1. **Get API Token**
   - Go to https://dash.cloudflare.com/profile/api-tokens
   - Click "Create Token"
   - Use "Custom token" template
   - Permissions: `Cloudflare Workers:Edit`, `Zone:Read`, `Account:Read`

2. **Get Account ID**
   - Go to Cloudflare Dashboard → Right sidebar shows "Account ID"

### Step 2: Configure GitHub Secrets

In your GitHub repository:
1. Go to Settings → Secrets and variables → Actions
2. Add these secrets:
   - `CLOUDFLARE_API_TOKEN`: Your Cloudflare API token
   - `CLOUDFLARE_ACCOUNT_ID`: Your Cloudflare account ID

### Step 3: Test the Workflow

```bash
# Make a change and push to trigger deployment
git add .
git commit -m "Test automatic deployment"
git push origin main
```

## Deployment Environments

### Production Deployment
- **Trigger**: Push to `main` branch
- **Environment**: `production`
- **URL**: `https://listrr-workers.your-subdomain.workers.dev`

### Staging Deployment  
- **Trigger**: Push to `develop` branch
- **Environment**: `staging`
- **URL**: `https://listrr-workers-staging.your-subdomain.workers.dev`

### Preview Deployments
- **Trigger**: Pull requests
- **Environment**: `staging` (with PR-specific URL)
- **URL**: Automatically commented on PR

## Branch Strategy

```
main (production)
├── develop (staging)
├── feature/auth-improvements
├── feature/list-filters
└── hotfix/critical-bug
```

**Workflow:**
1. Create feature branches from `develop`
2. Open PR to `develop` for staging deployment
3. Merge `develop` to `main` for production deployment

## Monitoring Deployments

### View Deployment Status
- **Cloudflare Dashboard**: Workers & Pages → Your app → Deployments
- **GitHub Actions**: Repository → Actions tab

### Deployment Logs
- Build logs available in both Cloudflare Dashboard and GitHub Actions
- Worker logs available in Cloudflare Dashboard → Workers & Pages → Your app → Logs

### Quick Rollback
```bash
# Manual rollback via CLI
wrangler rollback --env production

# Or use Cloudflare Dashboard → Deployments → Rollback
```

## Custom Domain Setup

1. **Add Custom Domain** in Cloudflare Pages
   - Go to your Pages app → Custom domains
   - Add domain: `api.yourdomain.com`

2. **Configure DNS**
   - Add CNAME record pointing to your Workers domain
   - Or use Cloudflare proxy (orange cloud)

3. **Update CORS Configuration**
   ```typescript
   // In src/index.ts
   app.use('*', cors({
     origin: ['https://yourdomain.com', 'https://api.yourdomain.com'],
     // ...
   }));
   ```

## Testing the Integration

### Verify Automatic Deployment

1. **Make a small change**:
   ```typescript
   // In src/index.ts, update health check
   app.get('/health', (c) => {
     return c.json({ 
       status: 'healthy', 
       timestamp: new Date().toISOString(),
       environment: c.env.ENVIRONMENT,
       version: '1.0.1' // <- Add this
     });
   });
   ```

2. **Commit and push**:
   ```bash
   git add .
   git commit -m "Add version to health check"
   git push origin main
   ```

3. **Verify deployment**:
   ```bash
   # Test the deployed API
   curl https://your-worker-url.workers.dev/health
   ```

## Troubleshooting

### Common Issues

1. **Build Fails**: Check Node.js version in build settings
2. **Secrets Missing**: Verify all secrets are set in production environment
3. **Database Not Found**: Ensure D1 database binding is correct
4. **CORS Errors**: Update allowed origins for your domain

### Debug Commands

```bash
# Test build locally
npm run build

# Test deployment locally
wrangler dev

# Check production configuration
wrangler whoami
wrangler kv:namespace list
wrangler d1 list
```

Your Cloudflare Workers application is now set up for automatic deployments! Every push to your main branch will trigger a rebuild and deployment to production. 🚀
