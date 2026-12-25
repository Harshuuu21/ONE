/** A private PostgreSQL cluster in a folder of ONE's own, using the PostgreSQL programs already installed. */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const exe = process.platform === 'win32' ? '.exe' : '';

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

/** `databaseUrl` gives the port, user, password and database name. `extraDatabases` are created next to it. */
export function createCluster({ databaseUrl, dataDir, extraDatabases = [] }) {
  const url = new URL(databaseUrl);
  const db = {
    host: url.hostname,
    port: url.port || '5432',
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    name: url.pathname.slice(1),
  };
  // Outside the data folder: after a crash PostgreSQL waits 30 s for any file in there that is still open
  const logFile = `${dataDir}.log`;
  const binDir = findBinDir();
  const bin = (name) => (binDir ? path.join(binDir, name + exe) : name);
  const run = (name, args) =>
    spawnSync(bin(name), args, {
      encoding: 'utf8',
      windowsHide: true,
      env: { ...process.env, PGPASSWORD: db.password },
    });
  const login = ['-h', 'localhost', '-p', db.port, '-U', db.user];
  const isRunning = () => run('pg_ctl', ['status', '-D', dataDir]).status === 0;
  const isReady = () => run('pg_isready', ['-h', 'localhost', '-p', db.port]).status === 0;

  function create() {
    const pwFile = `${dataDir}.pw.tmp`;
    writeFileSync(pwFile, db.password);
    const init = run('initdb', [
      '-D', dataDir, '-U', db.user, '-E', 'UTF8', '--locale=C',
      '--auth=scram-sha-256', `--pwfile=${pwFile}`,
    ]);
    rmSync(pwFile, { force: true });
    if (init.status !== 0) throw new Error(`initdb failed: ${init.stderr || init.error?.message}`);
  }

  function ensureDatabase(name) {
    const exists = run('psql', [...login, '-d', 'postgres', '-tAc', `SELECT 1 FROM pg_database WHERE datname='${name}'`]);
    if (exists.status !== 0) throw new Error(`Cannot connect: ${exists.stderr}`);
    if (exists.stdout.trim() === '1') return;
    const created = run('createdb', [...login, name]);
    if (created.status !== 0) throw new Error(`createdb failed: ${created.stderr}`);
  }

  async function start() {
    if (!['localhost', '127.0.0.1'].includes(db.host)) {
      throw new Error(`The database address points at ${db.host}; this only manages a local database.`);
    }
    if (!existsSync(path.join(dataDir, 'PG_VERSION'))) create();
    if (!isRunning()) {
      if (isReady()) throw new Error(`Port ${db.port} is already used by another PostgreSQL.`);
      // A hidden console on Windows: with a visible one, closing its window would kill the database.
      spawnSync(
        bin('pg_ctl'),
        ['start', '-D', dataDir, '-l', logFile, '-o', `-p ${db.port} -c listen_addresses=localhost`],
        { stdio: 'ignore', windowsHide: true }
      );
    }
    for (let i = 0; i < 60 && !isReady(); i++) await new Promise((r) => setTimeout(r, 500));
    if (!isReady()) throw new Error(`PostgreSQL did not start. See ${logFile}`);
    for (const name of [db.name, ...extraDatabases]) ensureDatabase(name);
  }

  /** Returns false when it was not running. */
  function stop() {
    if (!isRunning()) return false;
    const res = run('pg_ctl', ['stop', '-D', dataDir, '-m', 'fast']);
    if (res.status !== 0) throw new Error(res.stderr);
    return true;
  }

  /** Runs a PostgreSQL client program, signed in to this cluster. */
  function client(name, args) {
    const res = run(name, [...login, ...args]);
    if (res.status !== 0) throw new Error(`${name} failed: ${res.stderr || res.error?.message}`);
    return res.stdout;
  }

  return { db, start, stop, isRunning, isReady, client };
}
