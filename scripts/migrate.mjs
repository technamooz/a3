import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const remote = process.argv.includes('--remote');
const target = remote ? '--remote' : '--local';
const configIndex = process.argv.indexOf('--config');
const config = configIndex >= 0 && process.argv[configIndex + 1] ? process.argv[configIndex + 1] : 'wrangler.json';

const root = new URL('..', import.meta.url).pathname;
const wrangler = join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler');

function run(args) {
  if (!existsSync(wrangler)) throw new Error('Local Wrangler is missing; run npm ci first.');
  return new Promise((resolve, reject) => {
    const child = spawn(wrangler, ['d1', 'migrations', 'apply', 'DB', target, '--config', config], {
      cwd: root,
      stdio: 'inherit',
      shell: process.platform === 'win32'
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`wrangler migration failed (${signal || code})`));
    });
  });
}

try {
  if (remote) {
    console.error('Remote D1 migration selected. Confirm the target account and backup before continuing.');
  }
  await run([]);
  console.log(`D1 migrations applied successfully (${target}).`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
