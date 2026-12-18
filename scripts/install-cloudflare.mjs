import { execFileSync, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const jsonPath = join(root, 'wrangler.json');
const tomlPath = join(root, 'wrangler.toml');
const wranglerBin = join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler');
const rl = createInterface({ input: process.stdin, output: process.stdout });

function ask(message, fallback = '') {
  return rl.question(`${message}${fallback ? ` [${fallback}]` : ''}\n> `).then((value) => value.trim() || fallback);
}

function ensureDependencies() {
  if (existsSync(wranglerBin)) return;
  console.log('Dependencies نصب نشده‌اند؛ اجرای npm ci با package-lock.json…');
  const result = spawnSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });
  if (result.status !== 0 || !existsSync(wranglerBin)) {
    throw new Error('نصب dependencyها شکست خورد. Node.js 22.19+ و دسترسی npm را بررسی کنید.');
  }
}

function run(args, options = {}) {
  try {
    return execFileSync(wranglerBin, args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
    ...options
    });
  } catch (error) {
    const details = [error.stdout, error.stderr].filter(Boolean).join('\n').trim();
    throw new Error(`wrangler ${args.join(' ')} failed${details ? `: ${details.slice(-1200)}` : ''}`);
  }
}

function interactiveRun(args) {
  const result = spawnSync(wranglerBin, args, {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });
  if (result.status !== 0) throw new Error(`wrangler ${args.join(' ')} failed`);
}

function parseJsonCommand(args) {
  try {
    const output = run(args).trim();
    const starts = [output.indexOf('['), output.indexOf('{')].filter((index) => index >= 0);
    return starts.length ? JSON.parse(output.slice(Math.min(...starts))) : null;
  } catch {
    return null;
  }
}

function findKvId() {
  try {
    const output = run(['kv', 'namespace', 'list']);
    const lines = output.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const kvLine = lines.findIndex((line) => /\bKV\b/i.test(line));
    const nearby = kvLine >= 0 ? lines.slice(Math.max(0, kvLine - 2), kvLine + 3).join(' ') : output;
    return nearby.match(/\b[a-f0-9]{32}\b/i)?.[0] || '';
  } catch {
    return '';
  }
}

function findD1Id() {
  const rows = parseJsonCommand(['d1', 'list', '--json']);
  const row = Array.isArray(rows) && rows.find((item) => item.name === 'technamooz_ai');
  return row?.uuid || row?.database_id || '';
}

function idFromOutput(text, pattern) {
  const match = text.match(pattern);
  return match?.[1] || '';
}

function secret(name, value) {
  if (!value) throw new Error(`${name} cannot be empty`);
  run(['secret', 'put', name], { input: `${value}\n` });
}

async function configureBindings(kvId, d1Id) {
  const config = JSON.parse(await readFile(jsonPath, 'utf8'));
  config.kv_namespaces[0].id = kvId;
  config.d1_databases[0].database_id = d1Id;
  await writeFile(jsonPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');

  // Keep the legacy TOML file aligned for users who explicitly select it.
  let toml = await readFile(tomlPath, 'utf8');
  toml = toml.replace(/(binding\s*=\s*"KV"\s*\n\s*id\s*=\s*)"[^"]*"/m, `$1"${kvId}"`);
  toml = toml.replace(/(binding\s*=\s*"DB"\s*\n\s*database_name\s*=\s*"technamooz_ai"\s*\n\s*database_id\s*=\s*)"[^"]*"/m, `$1"${d1Id}"`);
  await writeFile(tomlPath, toml, 'utf8');
}

async function main() {
  console.log('\nTechnamooz AI v2.0.0 — Cloudflare One-Command Installer\n');
  console.log('این installer فقط منابع حساب Cloudflare خود شما را تنظیم می‌کند.\n');

  try {
    ensureDependencies();
    console.log('بررسی Wrangler و حساب Cloudflare…');
    console.log(run(['--version']).trim());
    try {
      run(['whoami', '--json']);
    } catch {
      console.log('ورود به Cloudflare لازم است. پنجرهٔ مرورگر را تکمیل کنید.');
      interactiveRun(['login']);
    }

    let kvId = findKvId();
    if (!kvId) {
      console.log('ساخت KV namespace با نام KV…');
      const output = run(['kv', 'namespace', 'create', 'KV']);
      kvId = idFromOutput(output, /id\s*=\s*"([a-f0-9]{32})"/i);
    }
    if (!kvId) throw new Error('KV namespace ID پیدا نشد');

    let d1Id = findD1Id();
    if (!d1Id) {
      console.log('ساخت D1 database با نام technamooz_ai…');
      const output = run(['d1', 'create', 'technamooz_ai']);
      d1Id = idFromOutput(output, /database_id\s*=\s*"([a-f0-9-]{36})"/i);
    }
    if (!d1Id) throw new Error('D1 database ID پیدا نشد');

    await configureBindings(kvId, d1Id);
    console.log('wrangler.json و wrangler.toml با bindingهای واقعی به‌روزرسانی شدند.');

    const adminPassword = await ask('رمز قوی پنل admin را وارد کنید');
    if (adminPassword.length < 12) throw new Error('رمز admin باید حداقل ۱۲ نویسه باشد');

    const encryptionKey = randomBytes(32).toString('hex');
    secret('ADMIN_PASSWORD', adminPassword);
    secret('ENCRYPTION_KEY', encryptionKey);
    console.log('ADMIN_PASSWORD و ENCRYPTION_KEY در Cloudflare ذخیره شدند.');

    const telegramToken = await ask('Telegram bot token (اختیاری؛ برای رد کردن Enter بزنید)');
    if (telegramToken) {
      const telegramSecret = randomBytes(24).toString('hex');
      secret('TELEGRAM_BOT_TOKEN', telegramToken);
      secret('TELEGRAM_WEBHOOK_SECRET', telegramSecret);
      console.log('Telegram secrets ذخیره شدند. ثبت webhook بعد از deploy از پنل admin انجام می‌شود.');
    }

    const providerKey = await ask('OpenRouter API key (اختیاری؛ برای رد کردن Enter بزنید)');
    if (providerKey) secret('OPENROUTER_API_KEY', providerKey);

    const proceed = await ask('اجرای remote migration و deploy انجام شود؟ (Y/n)', 'Y');
    if (proceed.toLowerCase() === 'n') {
      console.log('Setup متوقف شد. برای ادامه بعداً npm run migrate -- --remote و npm run deploy را اجرا کنید.');
      return;
    }

    console.log('اجرای D1 remote migrations…');
    run(['d1', 'migrations', 'apply', 'technamooz_ai', '--remote', '--config', 'wrangler.json'], { stdio: 'inherit' });
    console.log('Deploy Worker و assets…');
    const deployed = run(['deploy', '--config', 'wrangler.json']);
    const workerUrl = deployed.match(/https:\/\/[a-z0-9-]+\.workers\.dev/i)?.[0] || '';

    console.log('\nنصب با موفقیت تمام شد.');
    console.log(workerUrl ? `Web Chat: ${workerUrl}` : 'آدرس Worker در خروجی Wrangler نمایش داده شد.');
    console.log(workerUrl ? `Admin: ${workerUrl}/admin` : 'Admin: /admin');
    console.log('اکنون وارد پنل admin شوید، providerها را تنظیم کنید و در صورت نیاز Telegram webhook را ثبت کنید.');
  } finally {
    rl.close();
  }
}

main().catch((error) => {
  console.error(`\nخطای installer: ${error.message || error}`);
  process.exitCode = 1;
});
