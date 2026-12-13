/**
 * Defensive limits for user-supplied ZIP/JAR archives (resource packs, client jars).
 * Protects against zip bombs, path traversal and runaway memory use (audit finding F-06).
 */
export interface ZipLimits {
  maxArchiveBytes: number;
  maxEntries: number;
  maxTotalUncompressedBytes: number;
  maxEntryUncompressedBytes: number;
  maxCompressionRatio: number;
}

export const DEFAULT_ZIP_LIMITS: ZipLimits = {
  maxArchiveBytes: 600 * 1024 * 1024, // client jars are ~30 MB; big packs stay well below this
  maxEntries: 200_000,
  maxTotalUncompressedBytes: 2 * 1024 * 1024 * 1024,
  maxEntryUncompressedBytes: 256 * 1024 * 1024,
  maxCompressionRatio: 1000,
};

export class ZipLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ZipLimitError';
  }
}

interface ZipEntryLike {
  name: string;
  dir?: boolean;
  // JSZip keeps the central-directory sizes here (no decompression needed).
  _data?: { uncompressedSize?: number; compressedSize?: number };
}

export function isUnsafeZipPath(name: string): boolean {
  const n = name.replace(/\\/g, '/');
  return n.startsWith('/') || /^[A-Za-z]:/.test(n) || n.split('/').some((seg) => seg === '..');
}

/** Validate an already-parsed archive (central directory only; nothing is decompressed). */
export function assertZipWithinLimits(
  files: Record<string, ZipEntryLike>,
  archiveBytes: number,
  limits: ZipLimits = DEFAULT_ZIP_LIMITS
): void {
  if (archiveBytes > limits.maxArchiveBytes) {
    throw new ZipLimitError(
      `Archive is too large (${Math.round(archiveBytes / 1048576)} MB, max ${Math.round(limits.maxArchiveBytes / 1048576)} MB).`
    );
  }
  const entries = Object.values(files);
  if (entries.length > limits.maxEntries) {
    throw new ZipLimitError(`Archive has too many entries (${entries.length}, max ${limits.maxEntries}).`);
  }
  let total = 0;
  for (const e of entries) {
    if (isUnsafeZipPath(e.name)) {
      throw new ZipLimitError(`Archive contains an unsafe path: ${e.name.slice(0, 80)}`);
    }
    if (e.dir) continue;
    const size = e._data?.uncompressedSize ?? 0;
    const comp = e._data?.compressedSize ?? 0;
    if (size > limits.maxEntryUncompressedBytes) {
      throw new ZipLimitError(`Archive entry is too large: ${e.name.slice(0, 80)}`);
    }
    if (comp > 0 && size / comp > limits.maxCompressionRatio && size > 1024 * 1024) {
      throw new ZipLimitError(`Suspicious compression ratio in: ${e.name.slice(0, 80)}`);
    }
    total += size;
    if (total > limits.maxTotalUncompressedBytes) {
      throw new ZipLimitError('Archive expands to too much data (possible zip bomb).');
    }
  }
}
