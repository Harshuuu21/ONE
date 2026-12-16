/**
 * Runs the backend tests against a separate database, so development data is never touched.
 *
 *   npm test                 every test
 *   npm test -- lending      only files whose path contains "lending"
 */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(backendDir, '.env') });

const url = new URL(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
if (!process.env.TEST_DATABASE_URL) url.pathname = `${url.pathname}_test`;

const env = {
  ...process.env,
  DATABASE_URL: url.href,
  NODE_ENV: 'test',
  SANDBOX_MODE: 'true',
  LOG_LEVEL: 'silent',
  OTP_COOLDOWN_SECONDS: '0',
};
const run = (args) =>
  spawnSync(process.execPath, args, { cwd: backendDir, env, stdio: 'inherit' }).status ?? 1;

if (run(['node_modules/prisma/build/index.js', 'migrate', 'deploy']) !== 0) process.exit(1);

const filter = process.argv[2] ?? '';
const files = readdirSync(path.join(backendDir, 'src'), { recursive: true })
  .map((f) => path.join('src', String(f)))
  .filter((f) => f.endsWith('.test.ts') && f.includes(filter));

// One file at a time: the integration tests share a database.
process.exit(run(['--import', 'tsx', '--test', '--test-concurrency=1', ...files]));
