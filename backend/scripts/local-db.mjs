/**
 * Project-local PostgreSQL for development.
 *
 *   node scripts/local-db.mjs start | stop | status
 *
 * Creates a private cluster in backend/.pgdata using the PostgreSQL binaries already
 * installed on this machine. Port, user, password and database name all come from
 * DATABASE_URL in backend/.env, so it never touches another PostgreSQL service.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(backendDir, '.env') });

const dataDir = path.join(backendDir, '.pgdata');
const logFile = path.join(dataDir, 'server.log');
const exe = process.platform === 'win32' ? '.exe' : '';

function fail(message) {
  console.error(`[db] ${message}`);
  process.exit(1);
}

function findBinDir() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const root = 'C:/Program Files/PostgreSQL';
  if (process.platform === 'win32' && existsSync(root)) {
    const newest = readdirSync(root)
      .filter((v) => existsSync(path.join(root, v, 'bin', 'initdb.exe')))
      .sort((a, b) => Number(b) - Number(a))[0];
    if (newest) return path.join(root, newest, 'bin');
  }
  return '';
}

const binDir = findBinDir();
const bin = (name) => (binDir ? path.join(binDir, name + exe) : name);
const run = (name, args, env = {}) =>
  spawnSync(bin(name), args, { encoding: 'utf8', env: { ...process.env, ...env } });

if (!process.env.DATABASE_URL) fail('DATABASE_URL is missing. Copy .env.example to .env first.');
const url = new URL(process.env.DATABASE_URL);
const db = {
  host: url.hostname,
  port: url.port || '5432',
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  name: url.pathname.slice(1),
};

const isRunning = () => run('pg_ctl', ['status', '-D', dataDir]).status === 0;
const isReady = () => run('pg_isready', ['-h', 'localhost', '-p', db.port]).status === 0;

async function start() {
  if (!['localhost', '127.0.0.1'].includes(db.host)) {
    fail(`DATABASE_URL points at ${db.host}; this script only manages a local database.`);
  }
  if (!existsSync(path.join(dataDir, 'PG_VERSION'))) {
    console.log('[db] Creating a private cluster in backend/.pgdata');
    const pwFile = path.join(backendDir, '.pgpass.tmp');
    writeFileSync(pwFile, db.password);
    const init = run('initdb', [
      '-D', dataDir, '-U', db.user, '-E', 'UTF8', '--locale=C',
      '--auth=scram-sha-256', `--pwfile=${pwFile}`,
    ]);
    rmSync(pwFile, { force: true });
    if (init.status !== 0) fail(`initdb failed: ${init.stderr || init.error?.message}`);
  }
  if (!isRunning()) {
    if (isReady()) fail(`Port ${db.port} is already used by another PostgreSQL. Change the port in DATABASE_URL.`);
    // A hidden console on Windows: with a visible one, closing its window would kill the database.
    spawnSync(
      bin('pg_ctl'),
      ['start', '-D', dataDir, '-l', logFile, '-o', `-p ${db.port} -c listen_addresses=localhost`],
      { stdio: 'ignore', windowsHide: true }
    );
  }
  for (let i = 0; i < 60 && !isReady(); i++) await new Promise((r) => setTimeout(r, 500));
  if (!isReady()) fail(`PostgreSQL did not start. See ${logFile}`);

  const conn = ['-h', 'localhost', '-p', db.port, '-U', db.user];
  const env = { PGPASSWORD: db.password };
  for (const name of [db.name, `${db.name}_test`]) {
    const exists = run('psql', [...conn, '-d', 'postgres', '-tAc', `SELECT 1 FROM pg_database WHERE datname='${name}'`], env);
    if (exists.status !== 0) fail(`Cannot connect: ${exists.stderr}`);
    if (exists.stdout.trim() !== '1') {
      const created = run('createdb', [...conn, name], env);
      if (created.status !== 0) fail(`createdb failed: ${created.stderr}`);
      console.log(`[db] Created database ${name}`);
    }
  }
  console.log(`[db] PostgreSQL is ready on localhost:${db.port}`);
}

function stop() {
  if (!isRunning()) return console.log('[db] Not running');
  const res = run('pg_ctl', ['stop', '-D', dataDir, '-m', 'fast']);
  if (res.status !== 0) fail(res.stderr);
  console.log('[db] Stopped');
}

const command = process.argv[2];
if (command === 'start') await start();
else if (command === 'stop') stop();
else if (command === 'status') console.log(isRunning() ? `[db] Running on localhost:${db.port}` : '[db] Not running');
else fail('Usage: node scripts/local-db.mjs start | stop | status');
