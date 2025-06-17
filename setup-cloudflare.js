#!/usr/bin/env node

/**
 * Setup script for Cloudflare resources
 * Run with: node setup-cloudflare.js
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

console.log('🚀 Setting up Cloudflare resources for Listrr Workers...\n');

const environments = ['development', 'staging', 'production'];

async function runCommand(command, description) {
  console.log(`📝 ${description}...`);
  try {
    const output = execSync(command, { encoding: 'utf8' });
    console.log(output);
    return output;
  } catch (error) {
    console.error(`❌ Failed: ${error.message}`);
    return null;
  }
}

async function setupDatabases() {
  console.log('\n📚 Setting up D1 databases...');
  
  for (const env of environments) {
    const dbName = env === 'development' ? 'listrr-db' : `listrr-db-${env}`;
    await runCommand(
      `wrangler d1 create ${dbName}`,
      `Creating ${env} database: ${dbName}`
    );
  }
}

async function setupKVNamespaces() {
  console.log('\n🗄️ Setting up KV namespaces...');
  
  for (const env of environments) {
    const envFlag = env === 'development' ? '' : ` --env ${env}`;
    
    await runCommand(
      `wrangler kv:namespace create "CACHE"${envFlag}`,
      `Creating ${env} CACHE namespace`
    );
    
    await runCommand(
      `wrangler kv:namespace create "SESSIONS"${envFlag}`,
      `Creating ${env} SESSIONS namespace`
    );
  }
}

async function runMigrations() {
  console.log('\n🔄 Running database migrations...');
  
  // Development
  await runCommand(
    'wrangler d1 migrations apply listrr-db --local',
    'Running development migrations (local)'
  );
  
  // Staging and Production migrations will be run after IDs are configured
  console.log('ℹ️ Staging and production migrations should be run after updating wrangler.toml with database IDs');
}

async function generateSecrets() {
  console.log('\n🔐 Generating example secrets...');
  
  const jwtSecret = crypto.randomBytes(64).toString('hex');
  
  const secretsExample = `
# Example secrets for Listrr Workers
# Set these using: wrangler secret put SECRET_NAME [--env environment]

JWT_SECRET=${jwtSecret}

# Get these from your OAuth applications:
TRAKT_CLIENT_ID=your_trakt_client_id
TRAKT_CLIENT_SECRET=your_trakt_client_secret
GITHUB_CLIENT_ID=your_github_client_id  
GITHUB_CLIENT_SECRET=your_github_client_secret
DISCORD_CLIENT_ID=your_discord_client_id
DISCORD_CLIENT_SECRET=your_discord_client_secret

# Commands to set secrets:
# Development:
wrangler secret put JWT_SECRET
wrangler secret put TRAKT_CLIENT_ID
wrangler secret put TRAKT_CLIENT_SECRET
wrangler secret put GITHUB_CLIENT_ID
wrangler secret put GITHUB_CLIENT_SECRET
wrangler secret put DISCORD_CLIENT_ID
wrangler secret put DISCORD_CLIENT_SECRET

# Staging:
wrangler secret put JWT_SECRET --env staging
wrangler secret put TRAKT_CLIENT_ID --env staging
# ... repeat for all secrets

# Production:
wrangler secret put JWT_SECRET --env production
wrangler secret put TRAKT_CLIENT_ID --env production
# ... repeat for all secrets
`;

  fs.writeFileSync('secrets-example.txt', secretsExample);
  console.log('📋 Generated secrets-example.txt with JWT secret and setup commands');
}

async function checkWrangler() {
  console.log('🔍 Checking Wrangler CLI...');
  
  try {
    const whoami = execSync('wrangler whoami', { encoding: 'utf8' });
    console.log(`✅ Logged in as: ${whoami.trim()}`);
  } catch (error) {
    console.log('❌ Not logged in to Cloudflare');
    console.log('Please run: wrangler login');
    process.exit(1);
  }
}

async function main() {
  await checkWrangler();
  await setupDatabases();
  await setupKVNamespaces();
  await runMigrations();
  await generateSecrets();
  
  console.log('\n✅ Setup complete!');
  console.log('\n📋 Next steps:');
  console.log('1. Copy the database and KV namespace IDs from the output above');
  console.log('2. Update wrangler.toml with the actual IDs');
  console.log('3. Set up your OAuth applications (Trakt, GitHub, Discord)');
  console.log('4. Set secrets using the commands in secrets-example.txt');
  console.log('5. Run database migrations for staging/production:');
  console.log('   wrangler d1 migrations apply listrr-db-staging --env staging');
  console.log('   wrangler d1 migrations apply listrr-db-prod --env production');
  console.log('6. Test with: npm run dev');
  console.log('7. Deploy to staging: npm run deploy:staging');
  console.log('8. Set up GitHub integration following GITHUB_SETUP_GUIDE.md');
}

main().catch(console.error);
