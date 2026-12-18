import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers.mjs';

test('initial persona seed rows match all 16 persona columns', () => {
  const sql = readFileSync(join(ROOT, 'migrations/0001_initial_schema.sql'), 'utf8');
  const match = sql.match(/INSERT OR IGNORE INTO personas[\s\S]*?;\n\n-- Default settings/);
  assert.ok(match, 'persona seed block must exist');
  const rows = match[0].split('\n').filter((line) => /^\('[^']+'/.test(line));
  assert.equal(rows.length, 16, 'all built-in personas must be seeded');
  for (const row of rows) {
    assert.match(
      row,
      /,'','\{\}',0,1,strftime\('%s','now'\),strftime\('%s','now'\)\)[,;]?$/,
      `persona row is missing the checklist/style/recommended value boundary: ${row}`
    );
  }
});
