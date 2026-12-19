import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const wrangler = join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler');
const argv = process.argv.slice(2);
const configIndex = argv.indexOf('--config');
const config = configIndex >= 0 && argv[configIndex + 1] ? argv[configIndex + 1] : 'wrangler.json';

if (!existsSync(wrangler)) {
  console.error('Local Wrangler is missing; run npm ci first.');
  process.exit(1);
}

function run(args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(wrangler, args, {
      cwd: root,
      stdio: 'inherit',
      shell: process.platform === 'win32'
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`wrangler ${args.join(' ')} failed (${signal || code})`));
    });
  });
}

try {
  console.error(`Using Wrangler config: ${config}`);
  console.error('Remote D1 migration selected. Confirm the target account and backup before continuing.');
  await run(['d1', 'migrations', 'apply', 'DB', '--remote', '--config', config]);
  await run(['deploy', '--config', config]);
} catch (error) {
  console.error(error.message || error);
  process.exitCode = 1;
}
