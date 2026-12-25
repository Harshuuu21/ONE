import { spawnSync } from 'node:child_process';
import { readdirSync, renameSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Builds the screens as plain files and copies them into the Android project.
 *
 * MOBILE_API_URL is the server the app talks to. The default is the server on this computer, which a
 * phone or emulator reaches after `adb reverse tcp:5000 tcp:5000`. A preview for phones on the same Wi-Fi
 * uses this computer's address there, such as http://192.168.1.2:4000/api.
 */
const server = process.env.MOBILE_API_URL;
if (server && !/^https:\/\/[^/]+\/api$|^http:\/\/(localhost|10\.[\d.]+|192\.168\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+):\d+\/api$/.test(server)) {
  console.error('MOBILE_API_URL must look like https://your-server/api');
  process.exit(1);
}
const env = {
  ...process.env,
  NEXT_PUBLIC_MOBILE_APP: 'true',
  NEXT_PUBLIC_API_URL: server ?? 'http://localhost:5000/api',
  // Sample sign-in needs sandbox mode, which a public server never runs
  ...(server?.startsWith('https://') ? { NEXT_PUBLIC_DEMO_LOGIN: 'false' } : {}),
};

function run(command) {
  const { status } = spawnSync(`npx ${command}`, { stdio: 'inherit', shell: true, env });
  if (status !== 0) process.exit(status ?? 1);
}

/**
 * The browser asks for "__next.a.b.txt". On Windows, Next.js writes that as the folders "__next.a/b.txt",
 * so page changes would miss their preloaded data. This gives the files the names the browser expects.
 */
function flattenPageData(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const path = join(folder, entry.name);
    if (!entry.name.startsWith('__next.')) {
      flattenPageData(path);
      continue;
    }
    for (const file of readdirSync(path, { recursive: true, withFileTypes: true })) {
      if (!file.isFile()) continue;
      const from = join(file.parentPath, file.name);
      renameSync(from, join(folder, relative(folder, from).split(sep).join('.')));
    }
    rmSync(path, { recursive: true });
  }
}

run('next build');
flattenPageData('out');
run('cap sync android');
