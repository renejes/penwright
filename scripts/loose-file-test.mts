import assert from 'node:assert/strict';
import { planLooseFile } from '../src/shared/looseFile.ts';

const taken = new Set<string>();
const exists = (rel: string) => taken.has(rel);

const md = planLooseFile('md', 'Recherche-Notiz', exists);
assert.equal(md.ok, true);
if (md.ok) {
  assert.equal(md.rel, 'notes/Recherche-Notiz.md');
  assert.equal(md.content.startsWith('# Recherche-Notiz'), true);
  assert.equal(md.content.includes('#include'), false);
  taken.add(md.rel);
}

const again = planLooseFile('md', 'Recherche-Notiz.md', exists);
assert.equal(again.ok && again.rel, 'notes/Recherche-Notiz-2.md');

const typ = planLooseFile('typ', 'skizze', exists);
assert.equal(typ.ok, true);
if (typ.ok) {
  assert.equal(typ.rel, 'notes/skizze.typ');
  assert.equal(typ.content.includes('#include'), false);
}

assert.deepEqual(planLooseFile('md', '   ', exists), { ok: false, reason: 'empty' });
assert.deepEqual(planLooseFile('typ', '../main', exists).ok, true);
if (planLooseFile('typ', '../main', exists).ok) {
  const escaped = planLooseFile('typ', '../main', exists);
  assert.equal(escaped.ok && escaped.rel.startsWith('notes/'), true);
  assert.equal(escaped.ok && escaped.rel.includes('..'), false);
}

console.log('loose-file-test: ok');
