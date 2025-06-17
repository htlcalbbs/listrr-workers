# PowerShell script to set Cloudflare Workers secrets
# Run this after getting your OAuth credentials

Write-Host "Setting up Cloudflare Workers secrets..."
Write-Host "Make sure you have your OAuth credentials ready!"
Write-Host ""

# Development environment secrets
Write-Host "Setting development environment secrets..."
npx wrangler secret put TRAKT_CLIENT_ID --env=""
npx wrangler secret put TRAKT_CLIENT_SECRET --env=""
npx wrangler secret put GITHUB_CLIENT_ID --env=""
npx wrangler secret put GITHUB_CLIENT_SECRET --env=""
npx wrangler secret put DISCORD_CLIENT_ID --env=""
npx wrangler secret put DISCORD_CLIENT_SECRET --env=""

Write-Host ""
Write-Host "Development secrets set! To set staging/production secrets, run:"
Write-Host "npx wrangler secret put SECRET_NAME --env staging"
Write-Host "npx wrangler secret put SECRET_NAME --env production"
