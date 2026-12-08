import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LruCache } from './lru-cache.ts';

describe('LruCache', () => {
  describe('constructor', () => {
    it('rejects negative capacity', () => {
      assert.throws(() => new LruCache(-1), RangeError);
    });

    it('rejects non-integer capacity', () => {
      assert.throws(() => new LruCache(1.5), RangeError);
      assert.throws(() => new LruCache(Number.NaN), RangeError);
    });

    it('starts empty', () => {
      const cache = new LruCache<string, number>(3);
      assert.equal(cache.size, 0);
    });
  });

  describe('basic get/set/has/delete/clear', () => {
    it('stores and retrieves values', () => {
      const cache = new LruCache<string, number>(2);
      cache.set('a', 1);
      cache.set('b', 2);
      assert.equal(cache.get('a'), 1);
      assert.equal(cache.get('b'), 2);
      assert.equal(cache.size, 2);
    });

    it('returns undefined for missing keys', () => {
      const cache = new LruCache<string, number>(2);
      assert.equal(cache.get('missing'), undefined);
    });

    it('reports presence with has() without affecting recency', () => {
      const cache = new LruCache<string, number>(2);
      cache.set('a', 1);
      cache.set('b', 2);
      // Probe 'a' — should NOT rescue it from eviction.
      assert.equal(cache.has('a'), true);
      assert.equal(cache.has('z'), false);
      cache.set('c', 3); // evicts LRU, which is still 'a'
      assert.equal(cache.has('a'), false);
      assert.equal(cache.has('b'), true);
      assert.equal(cache.has('c'), true);
    });

    it('deletes entries and reports whether one was removed', () => {
      const cache = new LruCache<string, number>(2);
      cache.set('a', 1);
      assert.equal(cache.delete('a'), true);
      assert.equal(cache.delete('a'), false);
      assert.equal(cache.has('a'), false);
      assert.equal(cache.size, 0);
    });

    it('clears all entries', () => {
      const cache = new LruCache<string, number>(2);
      cache.set('a', 1);
      cache.set('b', 2);
      cache.clear();
      assert.equal(cache.size, 0);
      assert.equal(cache.get('a'), undefined);
    });

    it('returns this from set() for chaining', () => {
      const cache = new LruCache<string, number>(3);
      assert.equal(cache.set('a', 1).set('b', 2), cache);
      assert.equal(cache.size, 2);
    });
  });

  describe('eviction order', () => {
    it('evicts the least-recently-used entry on overflow', () => {
      const cache = new LruCache<string, number>(2);
      cache.set('a', 1);
      cache.set('b', 2);
      cache.set('c', 3); // 'a' is LRU and gets evicted
      assert.equal(cache.has('a'), false);
      assert.equal(cache.get('b'), 2);
      assert.equal(cache.get('c'), 3);
      assert.equal(cache.size, 2);
    });

    it('get() marks an entry as most-recently-used', () => {
      const cache = new LruCache<string, number>(2);
      cache.set('a', 1);
      cache.set('b', 2);
      assert.equal(cache.get('a'), 1); // 'a' now MRU, 'b' becomes LRU
      cache.set('c', 3); // evicts 'b'
      assert.equal(cache.has('b'), false);
      assert.equal(cache.has('a'), true);
      assert.equal(cache.has('c'), true);
    });

    it('set() on an existing key marks it as most-recently-used', () => {
      const cache = new LruCache<string, number>(2);
      cache.set('a', 1);
      cache.set('b', 2);
      cache.set('a', 10); // 'a' now MRU, 'b' becomes LRU
      cache.set('c', 3); // evicts 'b'
      assert.equal(cache.has('b'), false);
      assert.equal(cache.get('a'), 10);
      assert.equal(cache.get('c'), 3);
    });

    it('handles a longer eviction sequence', () => {
      const cache = new LruCache<number, number>(3);
      for (let i = 0; i < 5; i += 1) {
        cache.set(i, i * i);
      }
      // 0 and 1 evicted; 2, 3, 4 remain.
      assert.equal(cache.size, 3);
      assert.equal(cache.has(0), false);
      assert.equal(cache.has(1), false);
      assert.equal(cache.get(2), 4);
      assert.equal(cache.get(3), 9);
      assert.equal(cache.get(4), 16);
    });
  });

  describe('update-in-place', () => {
    it('overwrites the value without changing size', () => {
      const cache = new LruCache<string, number>(2);
      cache.set('a', 1);
      cache.set('a', 2);
      assert.equal(cache.get('a'), 2);
      assert.equal(cache.size, 1);
    });
  });

  describe('capacity edge cases', () => {
    it('capacity 1 holds only the most-recent entry', () => {
      const cache = new LruCache<string, number>(1);
      cache.set('a', 1);
      assert.equal(cache.get('a'), 1);
      cache.set('b', 2); // evicts 'a'
      assert.equal(cache.has('a'), false);
      assert.equal(cache.get('b'), 2);
      assert.equal(cache.size, 1);
    });

    it('capacity 0 stores nothing', () => {
      const cache = new LruCache<string, number>(0);
      cache.set('a', 1);
      assert.equal(cache.has('a'), false);
      assert.equal(cache.get('a'), undefined);
      assert.equal(cache.size, 0);
    });
  });
});
