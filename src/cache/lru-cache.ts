/**
 * A generic, dependency-free in-memory LRU (least-recently-used) cache.
 *
 * Both {@link LruCache.get} and {@link LruCache.set} count as a "use" and move
 * the affected entry to the most-recently-used position. When inserting a new
 * entry would exceed the configured capacity, the least-recently-used entry is
 * evicted.
 *
 * Recency is tracked by leveraging the insertion-order guarantee of `Map`: the
 * first key returned by the map's iterator is always the least-recently-used,
 * and re-inserting a key moves it to the most-recently-used position.
 */
export class LruCache<K, V> {
  private readonly capacity: number;
  private readonly entries = new Map<K, V>();

  /**
   * @param capacity Maximum number of entries to retain. Must be a non-negative
   *   integer. A capacity of `0` disables caching entirely (nothing is stored).
   */
  constructor(capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 0) {
      throw new RangeError(
        `LruCache capacity must be a non-negative integer, received: ${capacity}`,
      );
    }
    this.capacity = capacity;
  }

  /** Number of entries currently held in the cache. */
  get size(): number {
    return this.entries.size;
  }

  /**
   * Returns the value for `key`, or `undefined` if absent. Reading an existing
   * key marks it as the most-recently-used entry.
   */
  get(key: K): V | undefined {
    if (!this.entries.has(key)) {
      return undefined;
    }
    // Non-null assertion is safe: presence was verified above.
    const value = this.entries.get(key)!;
    // Re-insert to move the key to the most-recently-used position.
    this.entries.delete(key);
    this.entries.set(key, value);
    return value;
  }

  /**
   * Inserts or updates `key` with `value`, marking it as the most-recently-used
   * entry. Evicts the least-recently-used entry if capacity is exceeded.
   */
  set(key: K, value: V): this {
    if (this.capacity === 0) {
      return this;
    }
    // Delete first so a re-inserted key moves to the most-recently-used slot.
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.capacity) {
      // The first key in iteration order is the least-recently-used.
      const lruKey = this.entries.keys().next().value as K;
      this.entries.delete(lruKey);
    }
    return this;
  }

  /**
   * Returns whether `key` is present. This is a non-mutating probe and does
   * NOT affect recency.
   */
  has(key: K): boolean {
    return this.entries.has(key);
  }

  /** Removes `key`. Returns `true` if an entry was removed, `false` otherwise. */
  delete(key: K): boolean {
    return this.entries.delete(key);
  }

  /** Removes all entries from the cache. */
  clear(): void {
    this.entries.clear();
  }
}
