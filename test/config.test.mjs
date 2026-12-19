// ============================================================
//  Technamooz AI — release/config contract tests
//  Author: Amir Parsa (امیر پارسا)
// ============================================================

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { APP, PLATFORM_ORDER, PLATFORMS } from '../src/config.js';
import { ROOT, PUBLIC } from './helpers.mjs';

test('release metadata is technamooz-ai-version2.0.0 with Amir Parsa credit', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'technamooz-ai');
  assert.equal(pkg.version, '2.0.0');
  assert.match(pkg.description, /Workers AI, OpenRouter, OrcaRouter, OneRouter/);
  assert.match(pkg.author, /Amir Parsa/);
  assert.equal(APP.package, 'technamooz-ai-version2.0.0');
  assert.equal(APP.version, '2.0.0');
  assert.equal(APP.authorEn, 'Amir Parsa');
});

test('canonical JSON config uses KV + D1 + Workers AI + run_worker_first', () => {
  const wrangler = JSON.parse(readFileSync(join(ROOT, 'wrangler.json'), 'utf8'));
  assert.equal(wrangler.main, 'src/index.js');
  assert.equal(wrangler.assets.run_worker_first, true);
  assert.equal(wrangler.ai.binding, 'AI');
  assert.equal(wrangler.kv_namespaces[0].binding, 'KV');
  assert.equal(wrangler.d1_databases[0].binding, 'DB');
  assert.equal(existsSync(join(ROOT, 'wrangler.toml')), false);
});

test('release has a deterministic build script and installer does not use floating npx Wrangler', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const installer = readFileSync(join(ROOT, 'scripts/install-cloudflare.mjs'), 'utf8');
  const deploy = readFileSync(join(ROOT, 'scripts/deploy.mjs'), 'utf8');
  assert.match(pkg.scripts.build, /npm run check/);
  assert.match(pkg.scripts.build, /npm test/);
  assert.equal(pkg.scripts.deploy, 'node scripts/deploy.mjs');
  assert.equal(/npx\s+wrangler/.test(installer), false);
  assert.equal(installer.includes('wrangler.toml'), false);
  assert.match(deploy, /'d1', 'migrations', 'apply', 'DB', '--remote'/);
  assert.match(deploy, /'deploy', '--config'/);
  assert.match(installer, /npm.*ci/);
  assert.match(installer, /node_modules/);
});

test('canonical Workers Builds config has no account-specific resource IDs', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const wrangler = JSON.parse(readFileSync(join(ROOT, 'wrangler.json'), 'utf8'));
  assert.equal('id' in wrangler.kv_namespaces[0], false);
  assert.equal('database_id' in wrangler.d1_databases[0], false);
  assert.match(wrangler.d1_databases[0].database_name, /^technamooz_ai$/);
  assert.match(pkg.scripts['db:migrate:remote'], /migrations apply DB --remote/);
  assert.match(pkg.scripts.deploy, /scripts\/deploy\.mjs/);
});

test('all provider adapters are configured with HTTPS defaults', () => {
  assert.deepEqual(PLATFORM_ORDER, [
    'workersai', 'openrouter', 'orcarouter', 'onerouter',
    'gemini', 'groq', 'cerebras', 'sambanova',
    'huggingface', 'github', 'mistral', 'nvidia', 'cohere'
  ]);
  for (const id of PLATFORM_ORDER) {
    assert.ok(PLATFORMS[id], id);
    assert.ok(PLATFORMS[id].defaultModel);
    if (PLATFORMS[id].baseUrl) assert.match(PLATFORMS[id].baseUrl, /^https:\/\//);
  }
  assert.equal(PLATFORMS.onerouter.allowBaseUrl, true);
});

test('required public/admin assets exist and public HTML has no admin link', () => {
  for (const name of ['logo.svg', 'logo.png', 'favicon-32.png', 'apple-touch-icon.png', 'og-cover.png']) {
    assert.equal(existsSync(join(PUBLIC, 'assets', name)), true, name);
  }
  const publicHtml = readFileSync(join(PUBLIC, 'index.html'), 'utf8');
  assert.equal(publicHtml.includes('href="/admin"'), false);
  assert.match(publicHtml, /<script src="\/js\/bootstrap\.js" defer><\/script>/);
  assert.equal(/<script>/.test(publicHtml), false);
  const serviceWorker = readFileSync(join(PUBLIC, 'sw.js'), 'utf8');
  assert.match(serviceWorker, /url\.pathname\.startsWith\('\/api\/'\)/);
  assert.match(serviceWorker, /url\.pathname\.startsWith\('\/admin\/'\)/);
  assert.match(publicHtml, /og-cover\.png/);
  assert.match(publicHtml, /favicon-32\.png/);
  const adminHtml = readFileSync(join(PUBLIC, 'admin.html'), 'utf8');
  assert.match(adminHtml, /پنل مدیریت/);
});
