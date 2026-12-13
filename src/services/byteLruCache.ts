/**
 * Byte-budgeted LRU cache for proxied images (audit finding F-04).
 * The previous caches were bounded by ENTRY COUNT only, so e.g. 700 x 8 MB images
 * could in theory hold ~5.6 GB. This cache evicts least-recently-used entries until
 * the total payload fits `maxBytes`, and refuses entries larger than the whole budget.
 *
 * NOTE: erasable TypeScript only (no parameter properties/enums) because server.ts
 * runs through Node's native type stripping (`node server.ts`).
 */
export interface SizedValue {
  buffer: { byteLength: number };
}

export class ByteLruCache<V extends SizedValue> {
  private readonly map = new Map<string, V>();
  private bytes = 0;
  private readonly maxBytes: number;
  private readonly maxEntries: number;

  constructor(maxBytes: number, maxEntries = Number.POSITIVE_INFINITY) {
    this.maxBytes = maxBytes;
    this.maxEntries = maxEntries;
  }

  get size(): number {
    return this.map.size;
  }

  get totalBytes(): number {
    return this.bytes;
  }

  get(key: string): V | undefined {
    const v = this.map.get(key);
    if (v === undefined) return undefined;
    // refresh recency
    this.map.delete(key);
    this.map.set(key, v);
    return v;
  }

  /** Returns false when the value alone exceeds the budget (it is not stored). */
  set(key: string, value: V): boolean {
    const size = value.buffer.byteLength;
    if (size > this.maxBytes) return false;
    const prev = this.map.get(key);
    if (prev !== undefined) {
      this.bytes -= prev.buffer.byteLength;
      this.map.delete(key);
    }
    while (
      this.map.size > 0 &&
      (this.bytes + size > this.maxBytes || this.map.size >= this.maxEntries)
    ) {
      const oldest = this.map.keys().next().value as string;
      const ov = this.map.get(oldest)!;
      this.bytes -= ov.buffer.byteLength;
      this.map.delete(oldest);
    }
    this.map.set(key, value);
    this.bytes += size;
    return true;
  }
}
