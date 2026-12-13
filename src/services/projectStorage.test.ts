import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import {
  saveSnapshot,
  listSnapshots,
  loadSnapshot,
  clearSnapshots,
  MAX_SNAPSHOTS,
  ProjectStorageError,
} from './projectStorage';

test('saves and lists snapshots newest first, and loads the json back', async () => {
  const f = new IDBFactory();
  const a = await saveSnapshot('{"a":1}', 'one', f);
  const b = await saveSnapshot('{"b":2}', 'two', f);
  const list = await listSnapshots(f);
  assert.deepEqual(list.map((s) => s.name), ['two', 'one']);
  assert.equal(await loadSnapshot(b.id, f), '{"b":2}');
  assert.equal(await loadSnapshot(a.id, f), '{"a":1}');
  assert.equal(await loadSnapshot(9999, f), null);
});

test('ring buffer keeps only the newest MAX_SNAPSHOTS', async () => {
  const f = new IDBFactory();
  for (let i = 0; i < MAX_SNAPSHOTS + 3; i++) await saveSnapshot(`{"i":${i}}`, `p${i}`, f);
  const list = await listSnapshots(f);
  assert.equal(list.length, MAX_SNAPSHOTS);
  assert.equal(list[0].name, `p${MAX_SNAPSHOTS + 2}`);
  assert.equal(await loadSnapshot(list[0].id, f), `{"i":${MAX_SNAPSHOTS + 2}}`);
});

test('large payload (>5 MB, beyond localStorage quota) round-trips', async () => {
  const f = new IDBFactory();
  const big = JSON.stringify({ blocks: 'x'.repeat(6 * 1024 * 1024) });
  const meta = await saveSnapshot(big, 'big', f);
  assert.equal((await loadSnapshot(meta.id, f))?.length, big.length);
});

test('failures are surfaced as ProjectStorageError, not swallowed', async () => {
  const broken = {
    open() {
      throw new Error('boom');
    },
  } as unknown as IDBFactory;
  await assert.rejects(() => saveSnapshot('{}', 'x', broken), ProjectStorageError);
  await assert.rejects(() => saveSnapshot('{}', 'x', undefined as unknown as IDBFactory), (e) => e instanceof ProjectStorageError);
});

test('clearSnapshots empties the store', async () => {
  const f = new IDBFactory();
  await saveSnapshot('{}', 'x', f);
  await clearSnapshots(f);
  assert.equal((await listSnapshots(f)).length, 0);
});
