import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { assertZipWithinLimits, isUnsafeZipPath, ZipLimitError, DEFAULT_ZIP_LIMITS } from './zipLimits';

async function load(zip: JSZip) {
  const buf = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  return { loaded: await JSZip.loadAsync(buf), bytes: buf.byteLength };
}

test('normal resource pack passes zip limits', async () => {
  const z = new JSZip();
  z.file('pack.mcmeta', '{"pack":{"pack_format":34}}');
  z.file('assets/minecraft/textures/block/stone.png', new Uint8Array(2048).map((_, i) => (i * 7) % 256));
  const { loaded, bytes } = await load(z);
  assert.doesNotThrow(() => assertZipWithinLimits(loaded.files as any, bytes));
});

test('highly compressible bomb-like entry is rejected by ratio limit', async () => {
  const z = new JSZip();
  z.file('big.bin', new Uint8Array(8 * 1024 * 1024)); // zeros: compresses ~1000x+
  const { loaded, bytes } = await load(z);
  assert.throws(() => assertZipWithinLimits(loaded.files as any, bytes), ZipLimitError);
});

test('too many entries and oversized archives are rejected', async () => {
  const z = new JSZip();
  for (let i = 0; i < 20; i++) z.file(`f${i}.txt`, 'x');
  const { loaded, bytes } = await load(z);
  assert.throws(
    () => assertZipWithinLimits(loaded.files as any, bytes, { ...DEFAULT_ZIP_LIMITS, maxEntries: 10 }),
    ZipLimitError
  );
  assert.throws(
    () => assertZipWithinLimits(loaded.files as any, 10, { ...DEFAULT_ZIP_LIMITS, maxArchiveBytes: 5 }),
    ZipLimitError
  );
});

test('unsafe paths are detected', () => {
  assert.equal(isUnsafeZipPath('../evil.png'), true);
  assert.equal(isUnsafeZipPath('a/../../b'), true);
  assert.equal(isUnsafeZipPath('/abs/path'), true);
  assert.equal(isUnsafeZipPath('C:\\x'), true);
  assert.equal(isUnsafeZipPath('assets/minecraft/textures/block/stone.png'), false);
});
