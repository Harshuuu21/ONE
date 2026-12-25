/**
 * Runs ONE as a real server on this computer, apart from the development copy.
 *
 *   npm run live -- deploy            build the current code and put it live
 *   npm run live -- start | stop | status
 *   npm run live -- invite <number>   let someone sign in, with a code of their own
 *   npm run live -- uninvite <number>
 *   npm run live -- practice <6 digits>|off   that code signs in every number, with sample data and test banks
 *   npm run live -- wifi on|off   let phones on the same Wi-Fi in, only while practising
 *   npm run live -- address <https://...>   the public address people reach it at
 *   npm run live -- backup            save the database now (also done every day)
 *   npm run live -- restore <file>    bring a backup back
 *   npm run live -- autostart on|off  start with Windows
 *   npm run live -- run               what "start" keeps running in the background
 *
 * Everything lives in backend/.live: settings and secrets, database, backups, logs and the built code.
 */
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import os from 'node:os';
import {
  cpSync, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createCluster } from './lib/postgres.mjs';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const frontendDir = path.resolve(backendDir, '..', 'frontend');
const at = (...parts) => path.join(backendDir, '.live', ...parts);
const SETTINGS = at('settings.env');
const PID = at('running.pid');
const STOP = at('stop');
const WEB_PORT = 4000;
const API_PORT = 4001;
const DB_PORT = 5434;
/** Practice has its own database, so made-up data never mixes with the members' own. It is not backed up. */
const PRACTICE_DB = 'one_practice';
const TASK = 'ONE live server';
const DAY_MS = 86_400_000;
const BACKUPS_KEPT = 14;
/** Offered at /one-preview.apk while the Wi-Fi is let in, so a phone can install the app without a cable. */
const PREVIEW_APP = 'one-preview.apk';
const LOG_LIMIT = 10 * 1024 * 1024;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (text) => console.log(`[live] ${text}`);

// --- Settings ----------------------------------------------------------------

const readSettings = () => dotenv.parse(readFileSync(SETTINGS));
const saveSettings = (s) =>
  writeFileSync(
    SETTINGS,
    `# Private. Never share this file or put it on GitHub.\n${Object.entries(s).map(([k, v]) => `${k}="${v}"`).join('\n')}\n`,
    { mode: 0o600 }
  );

function ensureSettings() {
  mkdirSync(at('logs'), { recursive: true });
  mkdirSync(at('backups'), { recursive: true });
  if (existsSync(SETTINGS)) return;
  const secret = () => crypto.randomBytes(32).toString('hex');
  saveSettings({
    PUBLIC_URL: `http://localhost:${WEB_PORT}`,
    DATABASE_URL: `postgresql://one:${secret()}@localhost:${DB_PORT}/one_live?schema=public`,
    JWT_SECRET: secret(),
    JWT_REFRESH_SECRET: secret(),
    INVITED_TESTERS: '',
  });
}

/** This computer's own addresses on the networks it is connected to. */
const wifiAddresses = () =>
  Object.values(os.networkInterfaces()).flat()
    .filter((a) => a.family === 'IPv4' && /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(a.address))
    .map((a) => `http://${a.address}:${WEB_PORT}`);

const isPublic = (url) => new URL(url).hostname !== 'localhost';

const cluster = () => createCluster({ databaseUrl: readSettings().DATABASE_URL, dataDir: at('database'), extraDatabases: [PRACTICE_DB] });

function serverEnv() {
  const { PUBLIC_URL, PRACTICE_CODE = '', WIFI, ...secrets } = readSettings();
  const database = new URL(secrets.DATABASE_URL);
  if (PRACTICE_CODE) database.pathname = `/${PRACTICE_DB}`;
  return {
    ...process.env,
    ...secrets,
    NODE_ENV: 'production',
    DATABASE_URL: database.href,
    SANDBOX_MODE: String(Boolean(PRACTICE_CODE)),
    OTP_SANDBOX_CODE: PRACTICE_CODE,
    HOST: '127.0.0.1',
    PORT: String(API_PORT),
    // Only the tunnel's own entry is trusted: the website passes this header on as it came
    TRUST_PROXY_HOPS: PUBLIC_URL.startsWith('https://') ? '1' : '0',
    CLIENT_URL: PUBLIC_URL,
    ORIGIN: PUBLIC_URL,
    RP_ID: new URL(PUBLIC_URL).hostname,
    // The addresses the Android app's own screens use
    EXTRA_CLIENT_URLS: ['https://localhost', 'http://localhost', ...(WIFI === 'on' ? wifiAddresses() : [])].join(','),
  };
}

// --- Building ----------------------------------------------------------------

function must(command, cwd, env = {}) {
  const res = spawnSync(command, { cwd, shell: true, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', env: { ...process.env, ...env } });
  if (res.status !== 0) throw new Error(`"${command}" failed:\n${res.stdout}\n${res.stderr}`);
}

/** Builds next to the live copy and swaps at the end, so a failed build changes nothing. */
async function deploy() {
  ensureSettings();
  const next = at('next');
  rmSync(next, { recursive: true, force: true });
  say('Building the server');
  const modules = path.join(backendDir, 'node_modules');
  const generated = path.join(modules, '.prisma', 'client');
  const text = (file) => (existsSync(file) ? readFileSync(file, 'utf8').replace(/\s+/g, ' ').trim() : '');
  // Generating replaces a file that a running development server keeps open, so only when it is needed
  if (text(path.join(generated, 'schema.prisma')) !== text(path.join(backendDir, 'prisma', 'schema.prisma'))) {
    must('npx prisma generate', backendDir);
  }
  // The live server gets its own database client. Other packages are found in backend/node_modules
  for (const name of ['.prisma/client', '@prisma/client']) {
    cpSync(path.join(modules, name), path.join(next, 'server', 'node_modules', name), {
      recursive: true, filter: (file) => !/\.tmp\d+$/.test(file),
    });
  }
  must(`npx tsc -p tsconfig.build.json --outDir "${path.join(next, 'server', 'dist')}"`, backendDir);
  cpSync(path.join(backendDir, 'prisma'), path.join(next, 'server', 'prisma'), { recursive: true });
  cpSync(path.join(backendDir, 'package.json'), path.join(next, 'server', 'package.json'));
  say('Building the website');
  // The build rewrites this file, which belongs to the development copy
  const envTypes = path.join(frontendDir, 'next-env.d.ts');
  const before = readFileSync(envTypes);
  must('npx next build', frontendDir, {
    BUILD_STANDALONE: 'true',
    NEXT_TELEMETRY_DISABLED: '1',
    NEXT_PUBLIC_API_URL: '/api',
    NEXT_PUBLIC_DEMO_LOGIN: 'false',
    API_PROXY_URL: `http://127.0.0.1:${API_PORT}`,
  });
  writeFileSync(envTypes, before);
  const web = path.join(next, 'web');
  cpSync(path.join(frontendDir, '.next', 'standalone'), web, { recursive: true });
  cpSync(path.join(frontendDir, '.next', 'static'), path.join(web, '.next', 'static'), { recursive: true });
  cpSync(path.join(frontendDir, 'public'), path.join(web, 'public'), { recursive: true });

  const wasRunning = isRunning();
  if (wasRunning) {
    await backup();
    await stop();
  }
  rmSync(at('app'), { recursive: true, force: true });
  renameSync(next, at('app'));
  say('Ready');
  if (wasRunning) await start();
}

// --- Backups -----------------------------------------------------------------

const backups = () =>
  readdirSync(at('backups')).filter((f) => f.endsWith('.dump')).sort().map((f) => at('backups', f));

function backup() {
  const file = at('backups', `one-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`);
  // Written under another name first, so a half-finished file never looks like a backup
  cluster().client('pg_dump', ['-Fc', '-f', `${file}.part`, 'one_live']);
  renameSync(`${file}.part`, file);
  for (const old of backups().slice(0, -BACKUPS_KEPT)) rmSync(old);
  return file;
}

function backupIfDue() {
  const newest = backups().at(-1);
  if (newest && Date.now() - statSync(newest).mtimeMs < DAY_MS) return;
  backup();
}

async function restore(file) {
  if (!file || !existsSync(file)) throw new Error('Name the backup file to bring back. They are in backend/.live/backups');
  const wasRunning = isRunning();
  if (wasRunning) await stop();
  const db = cluster();
  await db.start();
  say(`Saved what was there first: ${backup()}`);
  db.client('pg_restore', ['--clean', '--if-exists', '--no-owner', '--single-transaction', '-d', 'one_live', path.resolve(file)]);
  db.stop();
  say('Restored');
  if (wasRunning) await start();
}

// --- Running -----------------------------------------------------------------

function isRunning() {
  if (!existsSync(PID)) return false;
  try {
    process.kill(Number(readFileSync(PID, 'utf8')), 0);
    return true;
  } catch {
    return false;
  }
}

const isListening = (port) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1', timeout: 2000 });
    const answer = (isOpen) => () => {
      socket.destroy();
      resolve(isOpen);
    };
    socket.on('connect', answer(true)).on('error', answer(false)).on('timeout', answer(false));
  });

const answers = (url) => fetch(url, { signal: AbortSignal.timeout(8000) }).then((r) => r.ok).catch(() => false);
const isHealthy = async () =>
  (await answers(`http://127.0.0.1:${API_PORT}/health/ready`)) && (await answers(`http://127.0.0.1:${WEB_PORT}/login`));

/** Appends to a log file and starts a new one when it grows too large. */
function logTo(name) {
  const file = at('logs', `${name}.log`);
  let size = existsSync(file) ? statSync(file).size : 0;
  let stream = createWriteStream(file, { flags: 'a' });
  return (chunk) => {
    stream.write(chunk);
    size += chunk.length;
    if (size < LOG_LIMIT) return;
    size = 0;
    stream.end(() => {
      rmSync(`${file}.old`, { force: true });
      renameSync(file, `${file}.old`);
      stream = createWriteStream(file, { flags: 'a' });
    });
    stream = { write() {} };
  };
}

/** Keeps one program running: starts it again whenever it ends, more slowly if it keeps failing. */
function keepRunning(name, args, options, note) {
  const log = logTo(name);
  let child;
  let delay = 1000;
  let isStopping = false;
  const launch = () => {
    const startedAt = Date.now();
    child = spawn(process.execPath, args, { ...options, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', log);
    child.stderr.on('data', log);
    child.on('exit', (code) => {
      if (isStopping) return;
      delay = Date.now() - startedAt > 60_000 ? 1000 : Math.min(delay * 2, 60_000);
      note(`${name} ended with code ${code}. Starting it again in ${delay / 1000} s`);
      setTimeout(launch, delay);
    });
  };
  launch();
  return {
    restart: () => child.kill(),
    stop() {
      isStopping = true;
      child.kill();
    },
  };
}

async function run() {
  if (isRunning()) throw new Error('It is already running');
  if (!existsSync(at('app', 'server'))) throw new Error('Nothing is built yet. Run: npm run live -- deploy');
  ensureSettings();
  rmSync(STOP, { force: true });
  writeFileSync(PID, String(process.pid));
  const log = logTo('live');
  const note = (text) => log(Buffer.from(`${new Date().toISOString()} ${text}\n`));
  process.on('uncaughtException', (error) => note(`Problem: ${error.stack}`));

  const db = cluster();
  // Windows may still be starting up, so the first tries are allowed to fail
  for (let tries = 1; ; tries++) {
    try {
      await db.start();
      const migrated = spawnSync(process.execPath, [path.join(backendDir, 'node_modules/prisma/build/index.js'), 'migrate', 'deploy'], {
        cwd: at('app', 'server'), env: serverEnv(), encoding: 'utf8', windowsHide: true,
      });
      if (migrated.status !== 0) throw new Error(`Updating the tables failed: ${migrated.stdout} ${migrated.stderr}`);
      break;
    } catch (error) {
      note(error.message);
      if (tries === 10) {
        rmSync(PID, { force: true });
        throw error;
      }
      await wait(10_000);
    }
  }

  const api = keepRunning('server', ['dist/server.js'], { cwd: at('app', 'server'), env: serverEnv() }, note);
  const isOnWifi = readSettings().WIFI === 'on';
  const offered = at('app', 'web', 'public', PREVIEW_APP);
  rmSync(offered, { force: true });
  if (isOnWifi && existsSync(at(PREVIEW_APP))) cpSync(at(PREVIEW_APP), offered);
  const web = keepRunning('website', ['server.js'], {
    cwd: at('app', 'web'),
    env: { ...process.env, NODE_ENV: 'production', PORT: String(WEB_PORT), HOSTNAME: isOnWifi ? '0.0.0.0' : '127.0.0.1' },
  }, note);
  note('Started');

  let failures = 0;
  let sinceCheck = 0;
  while (!existsSync(STOP)) {
    await wait(1000);
    sinceCheck++;
    try {
      if (sinceCheck % 5 === 0 && !(await isListening(DB_PORT)) && !db.isReady()) {
        note('The database had stopped. Starting it again');
        await db.start();
      }
      if (sinceCheck < 30) continue;
      sinceCheck = 0;
      backupIfDue();
    } catch (error) {
      note(error.message);
    }
    failures = (await isHealthy()) ? 0 : failures + 1;
    if (failures >= 3) {
      note('Not answering. Restarting both programs');
      failures = 0;
      api.restart();
      web.restart();
    }
  }
  api.stop();
  web.stop();
  await wait(500);
  db.stop();
  note('Stopped');
  rmSync(STOP, { force: true });
  rmSync(PID, { force: true });
  process.exit(0);
}

async function start() {
  if (isRunning()) return say('Already running');
  if (hasTask()) powershell(`Start-ScheduledTask -TaskName '${TASK}'`);
  else {
    spawn(process.execPath, [fileURLToPath(import.meta.url), 'run'], {
      cwd: backendDir, detached: true, stdio: 'ignore', windowsHide: true,
    }).unref();
  }
  for (let i = 0; i < 60; i++) {
    await wait(1000);
    if (await isHealthy()) return say(`Running at ${readSettings().PUBLIC_URL}`);
  }
  throw new Error('It did not start in a minute. See backend/.live/logs');
}

async function stop() {
  if (!isRunning()) return say(cluster().stop() ? 'Stopped the database' : 'Not running');
  writeFileSync(STOP, '');
  for (let i = 0; i < 60 && isRunning(); i++) await wait(500);
  if (isRunning()) throw new Error('It did not stop. See backend/.live/logs/live.log');
  say('Stopped');
}

async function status() {
  const newest = backups().at(-1);
  const invited = readSettings().INVITED_TESTERS.split(',').filter(Boolean).length;
  say(isRunning() ? ((await isHealthy()) ? 'Running and healthy' : 'Running but not answering') : 'Not running');
  say(`Address: ${readSettings().PUBLIC_URL}`);
  say(`Invited numbers: ${invited}`);
  const { PRACTICE_CODE, WIFI } = readSettings();
  say(`Practice: ${PRACTICE_CODE ? `on, every number signs in with ${PRACTICE_CODE}` : 'off'}`);
  say(`Phones on this Wi-Fi: ${WIFI === 'on' ? wifiAddresses().join(' or ') : 'not let in'}`);
  say(`Last backup: ${newest ? statSync(newest).mtime.toLocaleString() : 'none yet'}`);
  say(`Starts with Windows: ${hasTask() ? 'yes' : 'no'}`);
}

// --- Windows -----------------------------------------------------------------

const powershell = (command) =>
  spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { encoding: 'utf8', windowsHide: true });

const hasTask = () =>
  process.platform === 'win32' && powershell(`Get-ScheduledTask -TaskName '${TASK}' -ErrorAction Stop`).status === 0;

function autostart(choice) {
  if (process.platform !== 'win32') throw new Error('This works on Windows only');
  const script =
    choice === 'on'
      ? `$a = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument '--headless "${process.execPath}" "${fileURLToPath(import.meta.url)}" run' -WorkingDirectory '${backendDir}'
         $t = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
         $s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit 0 -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
         Register-ScheduledTask -TaskName '${TASK}' -Action $a -Trigger $t -Settings $s -Description 'Keeps ONE running on this computer' -Force -ErrorAction Stop | Out-Null`
      : choice === 'off'
        ? `Unregister-ScheduledTask -TaskName '${TASK}' -Confirm:$false -ErrorAction Stop`
        : null;
  if (!script) throw new Error('Say "autostart on" or "autostart off"');
  const res = powershell(script);
  if (res.status !== 0) throw new Error(res.stderr);
  say(choice === 'on' ? 'It will start when you sign in to Windows' : 'It will no longer start with Windows');
}

// --- People ------------------------------------------------------------------

function digits(number = '') {
  const match = /^(?:\+?91)?([6-9]\d{9})$/.exec(number.replace(/[\s-]/g, ''));
  if (!match) throw new Error('Give a 10-digit Indian mobile number');
  return match[1];
}

async function changeInvites(number, add) {
  ensureSettings();
  const mobile = digits(number);
  const settings = readSettings();
  const others = settings.INVITED_TESTERS.split(',').filter((e) => e && !e.startsWith(`${mobile}:`));
  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  settings.INVITED_TESTERS = [...others, ...(add ? [`${mobile}:${code}`] : [])].join(',');
  saveSettings(settings);
  say(add ? `${mobile} can sign in with the code ${code}` : `${mobile} can no longer sign in`);
  await restartIfRunning();
}

async function setPractice(code) {
  ensureSettings();
  const settings = readSettings();
  if (code !== 'off' && !/^\d{6}$/.test(code ?? '')) throw new Error('Say "practice 123456" or "practice off"');
  if (code !== 'off' && isPublic(settings.PUBLIC_URL)) {
    throw new Error('Other people can reach this address, so practice stays off: its code would open every account');
  }
  // The Wi-Fi is only ever let in to made-up data
  saveSettings({ ...settings, ...(code === 'off' ? { PRACTICE_CODE: '', WIFI: 'off' } : { PRACTICE_CODE: code }) });
  say(code === 'off' ? 'Practice is off. Only invited numbers can sign in' : `Practice is on. Every number signs in with ${code}`);
  await restartIfRunning();
}

async function setWifi(choice) {
  ensureSettings();
  if (!['on', 'off'].includes(choice)) throw new Error('Say "wifi on" or "wifi off"');
  const settings = readSettings();
  if (choice === 'on' && !settings.PRACTICE_CODE) throw new Error('Turn on practice first. Messages on the Wi-Fi are not encrypted, so it is for made-up data only');
  saveSettings({ ...settings, WIFI: choice });
  say(choice === 'on' ? `Phones on this Wi-Fi can open ${wifiAddresses().join(' or ')}` : 'Only this computer can open it');
  await restartIfRunning();
}

async function setAddress(address) {
  ensureSettings();
  const url = new URL(address);
  if (url.protocol !== 'https:' && isPublic(url)) throw new Error('A public address must start with https://');
  const settings = { ...readSettings(), PUBLIC_URL: url.origin };
  if (isPublic(url) && settings.PRACTICE_CODE) {
    Object.assign(settings, { PRACTICE_CODE: '', WIFI: 'off' });
    say('Practice is now off, because other people can reach this address');
  }
  saveSettings(settings);
  say(`People reach it at ${url.origin}`);
  await restartIfRunning();
}

async function restartIfRunning() {
  if (!isRunning()) return;
  await stop();
  await start();
}

const [command, value] = process.argv.slice(2);
const commands = {
  deploy, start, stop, run, restore: () => restore(value),
  status: () => (ensureSettings(), status()),
  backup: () => say(`Saved ${backup()}`),
  autostart: () => autostart(value),
  invite: () => changeInvites(value, true),
  uninvite: () => changeInvites(value, false),
  practice: () => setPractice(value),
  wifi: () => setWifi(value),
  address: () => setAddress(value),
};

try {
  if (!commands[command]) throw new Error(`Say one of: ${Object.keys(commands).join(', ')}`);
  await commands[command]();
} catch (error) {
  console.error(`[live] ${error.message}`);
  process.exit(1);
}
