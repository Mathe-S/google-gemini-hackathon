#!/usr/bin/env node

/**
 * Setup Verification Script
 * Checks if all required dependencies and configurations are in place
 */

import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

const checks = [];
let hasErrors = false;

function check(name, condition, errorMsg, successMsg) {
  if (condition) {
    checks.push({ name, status: '✅', message: successMsg || 'OK' });
  } else {
    checks.push({ name, status: '❌', message: errorMsg });
    hasErrors = true;
  }
}

console.log('🔍 Verifying Project Setup...\n');

// Check Node.js version
const nodeVersion = process.version;
const nodeMajor = parseInt(nodeVersion.slice(1).split('.')[0]);
check(
  'Node.js Version',
  nodeMajor >= 18,
  `Node.js 18+ required, found ${nodeVersion}`,
  `Node.js ${nodeVersion}`
);

// Check if .env exists
const envExists = existsSync(join(rootDir, '.env'));
check(
  'Environment File',
  envExists,
  '.env file not found. Copy .env.example to .env',
  '.env file exists'
);

// Check required env variables
if (envExists) {
  const envContent = readFileSync(join(rootDir, '.env'), 'utf-8');
  
  const requiredVars = [
    'DATABASE_URL',
    'NEXT_PUBLIC_GEMINI_API_KEY',
    'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
    'CLERK_SECRET_KEY',
    'NEXT_PUBLIC_WEBSITE_URL'
  ];
  
  requiredVars.forEach(varName => {
    const hasVar = envContent.includes(`${varName}=`) && 
                   !envContent.includes(`${varName}="your-`) &&
                   !envContent.includes(`${varName}="pk_test_*`);
    check(
      `Env: ${varName}`,
      hasVar,
      `${varName} not configured in .env`,
      'Configured'
    );
  });
}

// Check node_modules
const nodeModulesExists = existsSync(join(rootDir, 'node_modules'));
check(
  'Node Modules',
  nodeModulesExists,
  'node_modules not found. Run: pnpm install',
  'Dependencies installed'
);

// Check face recognition models
const modelsDir = join(rootDir, 'public', 'models');
const modelsExist = existsSync(modelsDir);
check(
  'Face Recognition Models',
  modelsExist,
  'Models not found. Run: bash scripts/download-models.sh',
  'Models downloaded'
);

// Check Python requirements (optional)
const requirementsExists = existsSync(join(rootDir, 'agent_recommender', 'requirements.txt'));
check(
  'Python Requirements File',
  requirementsExists,
  'agent_recommender/requirements.txt not found',
  'Requirements file exists'
);

// Check agent_recommender .env (optional)
const agentEnvExists = existsSync(join(rootDir, 'agent_recommender', '.env'));
check(
  'Agent Recommender Config',
  agentEnvExists,
  'agent_recommender/.env not found (optional)',
  'Agent config exists'
);

// Print results
console.log('═'.repeat(60));
checks.forEach(({ name, status, message }) => {
  console.log(`${status} ${name.padEnd(30)} ${message}`);
});
console.log('═'.repeat(60));

if (hasErrors) {
  console.log('\n❌ Setup incomplete. Please fix the errors above.\n');
  console.log('Quick fixes:');
  console.log('  1. Copy .env.example to .env and fill in your API keys');
  console.log('  2. Run: pnpm install');
  console.log('  3. Run: bash scripts/download-models.sh');
  console.log('  4. Run: pnpm db:push');
  console.log('\nSee QUICKSTART.md for detailed instructions.\n');
  process.exit(1);
} else {
  console.log('\n✅ All checks passed! You\'re ready to run the application.\n');
  console.log('Start the app with: pnpm dev\n');
  process.exit(0);
}
