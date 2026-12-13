import test from 'node:test';
import assert from 'node:assert/strict';
import { ByteLruCache } from './byteLruCache';

const item = (n: number) => ({ buffer: Buffer.alloc(n), contentType: 'image/png' });

test('evicts least-recently-used entries to stay within the byte budget', () => {
  const c = new ByteLruCache(100);
  c.set('a', item(40));
  c.set('b', item(40));
  c.get('a'); // a is now most recent
  c.set('c', item(40)); // needs eviction: b is the oldest
  assert.equal(c.get('b'), undefined);
  assert.ok(c.get('a'));
  assert.ok(c.get('c'));
  assert.ok(c.totalBytes <= 100);
});

test('rejects a value larger than the whole budget', () => {
  const c = new ByteLruCache(50);
  assert.equal(c.set('big', item(51)), false);
  assert.equal(c.size, 0);
  assert.equal(c.totalBytes, 0);
});

test('replacing a key adjusts byte accounting', () => {
  const c = new ByteLruCache(100);
  c.set('a', item(60));
  c.set('a', item(10));
  assert.equal(c.totalBytes, 10);
  assert.equal(c.size, 1);
});

test('also honours the entry cap', () => {
  const c = new ByteLruCache(1000, 2);
  c.set('a', item(1));
  c.set('b', item(1));
  c.set('c', item(1));
  assert.equal(c.size, 2);
  assert.equal(c.get('a'), undefined);
});

test('worst case is bounded: many 8 MB images never exceed the budget', () => {
  const budget = 64 * 1024 * 1024;
  const c = new ByteLruCache(budget);
  for (let i = 0; i < 40; i++) c.set(`k${i}`, item(8 * 1024 * 1024));
  assert.ok(c.totalBytes <= budget);
  assert.equal(c.size, 8);
});
