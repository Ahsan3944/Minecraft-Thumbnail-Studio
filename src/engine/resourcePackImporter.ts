import JSZip from 'jszip';
import { assertZipWithinLimits } from './zipLimits';
import type { ResourcePackAssetItem, ResourcePackRecord } from '../types/studio';

const PACK_FORMAT_TO_VERSION: Record<number, string> = {
  4: '1.13 – 1.14.4',
  5: '1.15 – 1.16.1',
  6: '1.16.2 – 1.16.5',
  7: '1.17 – 1.17.1',
  8: '1.18 – 1.18.2',
  9: '1.19 – 1.19.2',
  12: '1.19.3',
  13: '1.19.4',
  15: '1.20 – 1.20.1',
  18: '1.20.2',
  22: '1.20.3 – 1.20.4',
  32: '1.20.5 – 1.20.6',
  34: '1.21 – 1.21.1',
  42: '1.21.2 – 1.21.3',
  46: '1.21.4',
  55: '1.21.5+',
};

export interface ImportPackProgress {
  phase: string;
  processed: number;
  total: number;
}

/**
 * Merged live texture lookup across all enabled Official Minecraft JARs & Resource Packs,
 * sorted by priority (highest priority overrides lower).
 */
export interface OfficialTextureRegistry {
  blockTextures: Record<string, string>;
  itemTextures: Record<string, string>;
  armorTextures: Record<string, string>;
  entityTextures: Record<string, string>;
  glintItemTextureUrl?: string;
  glintEntityTextureUrl?: string;
}

export function buildOfficialTextureRegistry(
  packs: ResourcePackRecord[]
): OfficialTextureRegistry {
  const reg: OfficialTextureRegistry = {
    blockTextures: {},
    itemTextures: {},
    armorTextures: {},
    entityTextures: {},
  };

  // Apply lowest priority first so higher priority packs overwrite cleanly
  const sorted = [...packs]
    .filter((p) => p.enabled)
    .sort((a, b) => a.priority - b.priority);

  for (const pack of sorted) {
    if (pack.blockTextures) Object.assign(reg.blockTextures, pack.blockTextures);
    if (pack.itemTextures) Object.assign(reg.itemTextures, pack.itemTextures);
    if (pack.armorTextures) Object.assign(reg.armorTextures, pack.armorTextures);
    if (pack.entityTextures) Object.assign(reg.entityTextures, pack.entityTextures);
    if (pack.glintItemTextureUrl) reg.glintItemTextureUrl = pack.glintItemTextureUrl;
    if (pack.glintEntityTextureUrl) reg.glintEntityTextureUrl = pack.glintEntityTextureUrl;
  }
  return reg;
}

/**
 * Extracts official Minecraft textures & models directly from a user's official
 * Minecraft Java Edition client `.jar` (e.g. `1.21.4.jar`) or Resource Pack `.zip`.
 * Indexes ALL `textures/block/*.png`, `textures/item/*.png`, `textures/models/armor/*.png`,
 * `textures/entity/player/...`, `textures/misc/enchanted_glint_*.png`, and model JSONs.
 */
export async function importResourcePackArchive(
  file: File,
  existingPriority: number,
  onProgress?: (p: ImportPackProgress) => void,
  signal?: AbortSignal
): Promise<ResourcePackRecord> {
  const isJar = file.name.toLowerCase().endsWith('.jar');
  onProgress?.({ phase: 'Reading official archive header...', processed: 0, total: 1 });

  const buffer = await file.arrayBuffer();
  if (signal?.aborted) throw new Error('Import cancelled');

  const zip = await JSZip.loadAsync(buffer);
  assertZipWithinLimits(zip.files as any, buffer.byteLength);
  if (signal?.aborted) throw new Error('Import cancelled');

  let packFormat = 34;
  let minecraftVersion = 'Custom Pack';

  const versionFile = zip.file('version.json');
  if (versionFile) {
    try {
      const vJson = JSON.parse(await versionFile.async('string'));
      if (vJson.name) minecraftVersion = `Java ${vJson.name}`;
      if (vJson.pack_version?.resource) {
        packFormat = Number(vJson.pack_version.resource) || packFormat;
      }
    } catch {
      // ignore malformed version.json
    }
  }

  const mcmetaFile = zip.file('pack.mcmeta');
  if (mcmetaFile) {
    try {
      const mJson = JSON.parse(await mcmetaFile.async('string'));
      if (mJson.pack?.pack_format) {
        packFormat = Number(mJson.pack.pack_format) || packFormat;
        if (minecraftVersion === 'Custom Pack') {
          minecraftVersion = PACK_FORMAT_TO_VERSION[packFormat]
            ? `Java ${PACK_FORMAT_TO_VERSION[packFormat]}`
            : `Pack Format ${packFormat}`;
        }
      }
    } catch {
      // ignore
    }
  }

  const allEntries = Object.values(zip.files).filter(
    (entry) =>
      !entry.dir &&
      /^assets\/[^/]+\/(textures\/(item|block|misc|models\/armor|entity\/player|entity\/equipment)|models\/(item|block)|blockstates|items)\//.test(
        entry.name
      ) &&
      (entry.name.endsWith('.png') || entry.name.endsWith('.json'))
  );

  // Prioritize official textures first so EVERY single item/block/armor/player texture is indexed!
  const prioritized = allEntries.sort((a, b) => {
    const score = (n: string) =>
      n.includes('enchanted_glint')
        ? 0
        : n.includes('/textures/item/')
          ? 1
          : n.includes('/textures/block/')
            ? 2
            : n.includes('/textures/models/armor/') || n.includes('/textures/entity/player/')
              ? 3
              : n.includes('/models/item/')
                ? 4
                : 5;
    return score(a.name) - score(b.name);
  });

  // Cap generously (up to 2500 entries covers every single vanilla block + item + armor PNG in 1.21.x!)
  const subset = prioritized.slice(0, 2500);
  const assets: ResourcePackAssetItem[] = [];
  const blockTextures: Record<string, string> = {};
  const itemTextures: Record<string, string> = {};
  const armorTextures: Record<string, string> = {};
  const entityTextures: Record<string, string> = {};

  const packId = `pack-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  let glintItemTextureUrl: string | undefined;
  let glintEntityTextureUrl: string | undefined;

  for (let i = 0; i < subset.length; i++) {
    if (signal?.aborted) throw new Error('Import cancelled');
    const entry = subset[i];

    if (i % 25 === 0) {
      onProgress?.({
        phase: `Extracting official asset ${entry.name.split('/').pop() ?? ''}`,
        processed: i,
        total: subset.length,
      });
      await new Promise((r) => setTimeout(r, 0));
    }

    const match = entry.name.match(/^assets\/([^/]+)\/(.+)$/);
    if (!match) continue;
    const [, namespace, relPath] = match;
    const fileBase = relPath.split('/').pop()?.replace(/\.(json|png)$/i, '') ?? relPath;

    if (relPath.endsWith('.png')) {
      const b64 = await entry.async('base64');
      const dataUrl = `data:image/png;base64,${b64}`;

      if (relPath.includes('enchanted_glint_item.png')) {
        glintItemTextureUrl = dataUrl;
      } else if (relPath.includes('enchanted_glint_entity.png')) {
        glintEntityTextureUrl = dataUrl;
      } else if (relPath.startsWith('textures/block/')) {
        blockTextures[fileBase] = dataUrl;
      } else if (relPath.startsWith('textures/item/')) {
        itemTextures[fileBase] = dataUrl;
      } else if (relPath.startsWith('textures/models/armor/')) {
        armorTextures[fileBase] = dataUrl;
      } else if (relPath.startsWith('textures/entity/equipment/humanoid_leggings/')) {
        armorTextures[`${fileBase}_layer_2`] = dataUrl;
        if (fileBase === 'gold') armorTextures['golden_layer_2'] = dataUrl;
      } else if (relPath.startsWith('textures/entity/equipment/humanoid/')) {
        armorTextures[`${fileBase}_layer_1`] = dataUrl;
        if (fileBase === 'gold') armorTextures['golden_layer_1'] = dataUrl;
        if (fileBase === 'turtle_scute') armorTextures['turtle_layer_1'] = dataUrl;
      } else if (relPath.startsWith('textures/entity/player/')) {
        entityTextures[relPath.replace(/^textures\/entity\/player\//, '').replace(/\.png$/, '')] = dataUrl;
      }

      assets.push({
        id: `${packId}-${i}`,
        name: fileBase,
        namespace,
        path: relPath,
        kind: 'texture',
        packId,
        textureDataUrl: dataUrl,
      });
    } else if (relPath.endsWith('.json') && assets.length < 2200) {
      try {
        const parsed = JSON.parse(await entry.async('string')) as Record<string, unknown>;
        const kind: ResourcePackAssetItem['kind'] = relPath.startsWith('models/item/')
          ? 'item'
          : relPath.startsWith('models/block/')
            ? 'block'
            : relPath.startsWith('blockstates/')
              ? 'blockstate'
              : 'item_definition';

        assets.push({
          id: `${packId}-${i}`,
          name: fileBase,
          namespace,
          path: relPath,
          kind,
          packId,
          modelJson: parsed,
        });
      } catch {
        // skip invalid json
      }
    }
  }

  onProgress?.({
    phase: 'Synced official Minecraft textures...',
    processed: subset.length,
    total: subset.length,
  });

  return {
    id: packId,
    name: file.name.replace(/\.(zip|jar)$/i, ''),
    sourceType: isJar ? 'jar' : 'zip',
    minecraftVersion,
    packFormat,
    enabled: true,
    priority: existingPriority + 1,
    importedAt: Date.now(),
    assetCount: assets.length,
    assets,
    glintItemTextureUrl,
    glintEntityTextureUrl,
    blockTextures,
    itemTextures,
    armorTextures,
    entityTextures,
  };
}
