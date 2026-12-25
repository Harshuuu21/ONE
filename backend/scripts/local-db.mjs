/**
 * Project-local PostgreSQL for development.
 *
 *   node scripts/local-db.mjs start | stop | status
 *
 * Keeps a private cluster in backend/.pgdata. Port, user, password and database name all come
 * from DATABASE_URL in backend/.env, so it never touches another PostgreSQL service.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createCluster } from './lib/postgres.mjs';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(backendDir, '.env') });

try {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing. Copy .env.example to .env first.');
  const name = new URL(process.env.DATABASE_URL).pathname.slice(1);
  const cluster = createCluster({
    databaseUrl: process.env.DATABASE_URL,
    dataDir: path.join(backendDir, '.pgdata'),
    extraDatabases: [`${name}_test`],
  });
  const command = process.argv[2];
  if (command === 'start') {
    await cluster.start();
    console.log(`[db] PostgreSQL is ready on localhost:${cluster.db.port}`);
  } else if (command === 'stop') console.log(cluster.stop() ? '[db] Stopped' : '[db] Not running');
  else if (command === 'status') {
    console.log(cluster.isRunning() ? `[db] Running on localhost:${cluster.db.port}` : '[db] Not running');
  } else throw new Error('Usage: node scripts/local-db.mjs start | stop | status');
} catch (error) {
  console.error(`[db] ${error.message}`);
  process.exit(1);
}
