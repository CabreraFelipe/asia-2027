// node --test metele/tools/backup-fixtures/  — decrypts every fixture with the V10.6 read path.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decrypt84, checksum84} from '../../../model84.mjs';
import {read844} from '../../../backup844.mjs';
import {inspectLegacy88} from '../../../migration88.mjs';

const out = name => JSON.parse(readFileSync(new URL('./out/' + name, import.meta.url), 'utf8'));
const manifest = out('manifest.json');

// Counted independently of make.mjs so a generator bug cannot agree with itself.
function count(p) {
  const L = p.legacy, sets = [];
  for (const w of Object.values(L.work)) for (const s of Object.values(w.ex)) sets.push(...s);
  let food = 0; for (const r of Object.values(L.diet)) food += Array.isArray(r.foods52) ? r.foods52.length : 0;
  return {
    bodyDays: Object.keys(L.body).length, weights: Object.values(L.body).filter(b => Number.isFinite(b.weight)).length,
    dietDays: Object.keys(L.diet).length, foodEntries: food,
    workoutSessions: Object.keys(L.work).length, workoutSets: sets.length, workoutSetsDone: sets.filter(s => s.done === true).length,
    photosLegacy: Object.keys(L.photos ?? {}).length, photosBody: Object.values(L.body).filter(b => typeof b.photo === 'string' && b.photo.startsWith('data:')).length,
    gymSessions: p.gym.sessions.length, gymRoutines: p.gym.routines.length, customRoutines: (L.settings?.routines826 ?? []).length,
    recipes: (L.settings?.recipes52 ?? []).length, favorites: (L.settings?.favorites52 ?? []).length, journalEntries: Object.keys(L.journal96 ?? {}).length,
    prefsFoods: p.preferences.foods.length,
    coachKeys: Object.values(p.coach844).filter(v => v !== null).length, presentationKeys: Object.values(p.presentation844).filter(v => v !== null).length,
  };
}

for (const [name, m] of Object.entries(manifest.fixtures)) {
  test(name, async () => {
    const envelope = out(m.file);
    assert.equal(envelope.format, 'asia84-encrypted-v1');
    const inner = await decrypt84(envelope, m.passphrase);
    assert.equal(inner.payload.format, 'asia84-portable-v1');
    assert.equal(inner.sha256, await checksum84(inner.payload));
    const p = await read844(envelope, m.passphrase); // full V10.6 reader incl. all validators
    assert.deepEqual(inspectLegacy88(p.legacy), m.inspectLegacy88);
    assert.deepEqual(count(p), m.counts);
  });
}

test('corrupt.json fails to decrypt', async () => {
  const m = manifest.corrupt;
  await assert.rejects(decrypt84(out(m.file), m.passphrase));
  await assert.rejects(read844(out(m.file), m.passphrase));
});

test('wrong passphrase fails', async () => {
  await assert.rejects(decrypt84(out('small.json'), 'not-the-right-passphrase'));
});

test('fixtures stay under 5 MB', () => {
  const total = [...Object.values(manifest.fixtures).map(m => m.file), 'corrupt.json'].reduce((n, f) => n + readFileSync(new URL('./out/' + f, import.meta.url)).length, 0);
  assert.ok(total < 5e6, total + ' bytes');
});
