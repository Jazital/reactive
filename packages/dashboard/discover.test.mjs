import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { discoverPages } from './discover.mjs';

test('inventories App Router pages, including grouped, dynamic, and encoded paths', () => {
  const project = mkdtempSync(join(tmpdir(), 'reactive-pages-'));
  try {
    for (const source of [
      'src/app/page.tsx',
      'src/app/(shop)/products/[slug]/page.jsx',
      'src/app/%5Fhelp/page.js',
      'src/app/_private/page.js',
      'src/app/@modal/page.js',
      'src/app/(.)item/page.js',
      'src/app/api/route.ts',
    ]) {
      const file = join(project, source);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, '');
    }
    assert.deepEqual(discoverPages(project).map(({ route, dynamic }) => [route, dynamic]), [
      ['/', false],
      ['/_help', false],
      ['/products/[slug]', true],
    ]);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});
