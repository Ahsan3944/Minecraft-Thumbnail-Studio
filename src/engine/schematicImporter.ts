import type {
  BackgroundBlock,
  BackgroundSkyPreset,
  BackgroundWorldData,
  BlockShapeCode,
} from '../types/studio';
import {
  BACKGROUND_SCHEMA_VERSION,
  createDefaultAtmosphere,
  createDefaultBackdropImage,
} from './backgroundBuilder';

export type SchematicFormatKind = 'schem' | 'litematic' | 'schematic' | 'mca';

export interface SchematicImportResult {
  ok: boolean;
  error?: string;
  format?: SchematicFormatKind;
  name?: string;
  totalRawBlocks?: number;
  visibleBlocks?: number;
  dimensions?: [number, number, number];
  worldData?: BackgroundWorldData;
}

export interface ParsedBlockState {
  blockId: string;
  shape: BlockShapeCode;
}

const SKIP_EXACT = new Set([
  'air',
  'cave_air',
  'void_air',
  'barrier',
  'light',
  'structure_void',
  'structure_block',
  'jigsaw',
  'tripwire',
  'string',
  'tripwire_hook',
  'redstone_wire',
  'repeater',
  'comparator',
  'lever',
  'item_frame',
  'glow_item_frame',
  'painting',
  'cobweb',
  'vine',
  'cave_vines',
  'cave_vines_plant',
  'weeping_vines',
  'weeping_vines_plant',
  'twisting_vines',
  'twisting_vines_plant',
  'hanging_roots',
  'spore_blossom',
  'sculk_vein',
  'glow_lichen',
  'lily_pad',
  'kelp',
  'kelp_plant',
  'seagrass',
  'tall_seagrass',
  'pink_petals',
  'leaf_litter',
  'amethyst_cluster',
  'small_amethyst_bud',
  'medium_amethyst_bud',
  'large_amethyst_bud',
  'sea_pickle',
  'cake',
  'cocoa',
  'rail',
  'powered_rail',
  'detector_rail',
  'activator_rail',
]);

const TRANSPARENT_BLOCKS = new Set([
  'glass',
  'tinted_glass',
  'white_stained_glass',
  'gray_stained_glass',
  'light_gray_stained_glass',
  'black_stained_glass',
  'yellow_stained_glass',
  'blue_stained_glass',
  'red_stained_glass',
  'purple_stained_glass',
  'lime_stained_glass',
  'water_block',
  'lava_block',
  'lantern',
  'soul_lantern',
  'torch',
  'oak_leaves',
  'spruce_leaves',
  'birch_leaves',
  'cherry_leaves',
  'azalea_leaves',
  'flowering_azalea_leaves',
  'copper_grate',
  'spawner',
  'beacon',
  'ice',
  'slime_block',
  'honey_block',
  'iron_bars',
  'chain',
]);

const WOOD_BASES = new Set([
  'oak',
  'spruce',
  'birch',
  'jungle',
  'acacia',
  'dark_oak',
  'mangrove',
  'cherry',
  'crimson',
  'warped',
  'bamboo',
  'pale_oak',
]);

const WALL_AND_SLAB_MAP: Record<string, string> = {
  brick: 'bricks',
  stone_brick: 'stone_bricks',
  mossy_stone_brick: 'mossy_stone_bricks',
  mud_brick: 'mud_bricks',
  deepslate_brick: 'deepslate_bricks',
  deepslate_tile: 'deepslate_tiles',
  nether_brick: 'nether_bricks',
  red_nether_brick: 'red_nether_bricks',
  polished_blackstone_brick: 'polished_blackstone_bricks',
  polished_blackstone: 'polished_blackstone',
  end_stone_brick: 'end_stone_bricks',
  prismarine: 'prismarine',
  prismarine_brick: 'prismarine_bricks',
  quartz: 'quartz_block',
  smooth_quartz: 'quartz_block',
  sandstone: 'sandstone',
  smooth_sandstone: 'sandstone',
  cut_sandstone: 'sandstone',
  red_sandstone: 'orange_terracotta',
  smooth_red_sandstone: 'orange_terracotta',
  purpur: 'purpur_block',
  tuff_brick: 'tuff_bricks',
  cut_copper: 'cut_copper',
  exposed_cut_copper: 'exposed_cut_copper',
  weathered_cut_copper: 'weathered_cut_copper',
  oxidized_cut_copper: 'oxidized_cut_copper',
  smooth_stone: 'stone',
  petrified_oak: 'oak_planks',
  bamboo_mosaic: 'bamboo_mosaic',
  polished_andesite: 'polished_andesite',
  polished_diorite: 'polished_diorite',
  polished_granite: 'polished_granite',
  polished_deepslate: 'polished_deepslate',
  polished_tuff: 'polished_tuff',
  cobbled_deepslate: 'cobbled_deepslate',
  cobblestone: 'cobblestone',
  mossy_cobblestone: 'mossy_cobblestone',
  stone: 'stone',
  andesite: 'andesite',
  diorite: 'diorite',
  granite: 'granite',
  tuff: 'tuff',
  blackstone: 'blackstone',
  dark_prismarine: 'dark_prismarine',
};

const BLOCK_ALIAS_MAP: Record<string, string> = {
  smooth_quartz: 'quartz_block',
  quartz_pillar: 'quartz_block',
  chiseled_quartz_block: 'quartz_block',
  smooth_sandstone: 'sandstone',
  cut_sandstone: 'sandstone',
  chiseled_sandstone: 'sandstone',
  red_sandstone: 'orange_terracotta',
  smooth_red_sandstone: 'orange_terracotta',
  cut_red_sandstone: 'orange_terracotta',
  chiseled_red_sandstone: 'orange_terracotta',
  chiseled_polished_blackstone: 'polished_blackstone',
  cracked_polished_blackstone_bricks: 'polished_blackstone_bricks',
  cracked_deepslate_bricks: 'deepslate_bricks',
  cracked_deepslate_tiles: 'deepslate_tiles',
  chiseled_deepslate: 'polished_deepslate',
  smooth_stone: 'stone',
  pale_oak_planks: 'birch_planks',
  pale_oak_log: 'birch_log',
  stripped_pale_oak_log: 'stripped_birch_log',
  warped_wart_block: 'warped_planks',
  nether_wart_block: 'crimson_planks',
  farmland: 'dirt',
  rooted_dirt: 'coarse_dirt',
  suspicious_sand: 'sand',
  suspicious_gravel: 'gravel',
  jungle_leaves: 'oak_leaves',
  dark_oak_leaves: 'spruce_leaves',
  mangrove_leaves: 'oak_leaves',
  acacia_leaves: 'oak_leaves',
  brown_mushroom_block: 'brown_terracotta',
  red_mushroom_block: 'red_terracotta',
  cracked_nether_bricks: 'nether_bricks',
  chiseled_nether_bricks: 'nether_bricks',
  chiseled_tuff: 'tuff_bricks',
  chiseled_tuff_bricks: 'tuff_bricks',
  brown_concrete: 'brown_terracotta',
  light_gray_concrete: 'gray_concrete',
  cyan_stained_glass: 'blue_stained_glass',
  light_blue_stained_glass: 'blue_stained_glass',
  orange_stained_glass: 'yellow_stained_glass',
  magenta_stained_glass: 'purple_stained_glass',
  pink_stained_glass: 'purple_stained_glass',
  green_stained_glass: 'lime_stained_glass',
  brown_stained_glass: 'gray_stained_glass',
  water: 'water_block',
  lava: 'lava_block',
  trapped_chest: 'chest',
  ender_chest: 'obsidian',
  chiseled_bookshelf: 'bookshelf',
  lectern: 'oak_planks',
  cauldron: 'polished_deepslate',
  water_cauldron: 'polished_deepslate',
  lava_cauldron: 'magma_block',
  powder_snow_cauldron: 'snow_block',
  hopper: 'polished_deepslate',
  grindstone: 'stone',
  stonecutter: 'stone',
  composter: 'spruce_planks',
  scaffolding: 'bamboo_planks',
  bamboo: 'bamboo_block',
  shulker_box: 'purple_concrete',
};

const LEGACY_MCEDIT_ID_MAP: Record<number, { blockId: string; shape?: BlockShapeCode }> = {
  1: { blockId: 'stone' },
  2: { blockId: 'grass_block' },
  3: { blockId: 'dirt' },
  4: { blockId: 'cobblestone' },
  5: { blockId: 'oak_planks' },
  7: { blockId: 'bedrock' },
  8: { blockId: 'water_block' },
  9: { blockId: 'water_block' },
  10: { blockId: 'lava_block' },
  11: { blockId: 'lava_block' },
  12: { blockId: 'sand' },
  13: { blockId: 'gravel' },
  14: { blockId: 'gold_ore' },
  15: { blockId: 'iron_ore' },
  16: { blockId: 'coal_ore' },
  17: { blockId: 'oak_log' },
  18: { blockId: 'oak_leaves' },
  20: { blockId: 'glass' },
  21: { blockId: 'lapis_ore' },
  22: { blockId: 'lapis_block' },
  24: { blockId: 'sandstone' },
  35: { blockId: 'white_wool' },
  41: { blockId: 'gold_block' },
  42: { blockId: 'iron_block' },
  43: { blockId: 'stone_bricks' },
  44: { blockId: 'stone_bricks', shape: 'slab_b' },
  45: { blockId: 'bricks' },
  46: { blockId: 'tnt' },
  47: { blockId: 'bookshelf' },
  48: { blockId: 'mossy_cobblestone' },
  49: { blockId: 'obsidian' },
  50: { blockId: 'torch', shape: 'rod' },
  53: { blockId: 'oak_planks', shape: 'stair_n' },
  54: { blockId: 'chest' },
  56: { blockId: 'diamond_ore' },
  57: { blockId: 'diamond_block' },
  58: { blockId: 'crafting_table' },
  61: { blockId: 'furnace' },
  67: { blockId: 'cobblestone', shape: 'stair_n' },
  73: { blockId: 'redstone_ore' },
  79: { blockId: 'ice' },
  80: { blockId: 'snow_block' },
  82: { blockId: 'clay' },
  85: { blockId: 'oak_planks', shape: 'fence' },
  87: { blockId: 'netherrack' },
  88: { blockId: 'soul_sand' },
  89: { blockId: 'glowstone' },
  90: { blockId: 'nether_portal' },
  95: { blockId: 'white_stained_glass' },
  98: { blockId: 'stone_bricks' },
  101: { blockId: 'iron_bars', shape: 'pane' },
  102: { blockId: 'glass', shape: 'pane' },
  109: { blockId: 'stone_bricks', shape: 'stair_n' },
  112: { blockId: 'nether_bricks' },
  116: { blockId: 'enchanting_table' },
  121: { blockId: 'end_stone' },
  123: { blockId: 'redstone_lamp' },
  124: { blockId: 'redstone_lamp' },
  129: { blockId: 'emerald_ore' },
  133: { blockId: 'emerald_block' },
  138: { blockId: 'beacon' },
  139: { blockId: 'cobblestone', shape: 'wall' },
  152: { blockId: 'redstone_block' },
  155: { blockId: 'quartz_block' },
  159: { blockId: 'terracotta' },
  160: { blockId: 'white_stained_glass', shape: 'pane' },
  162: { blockId: 'dark_oak_log' },
  168: { blockId: 'prismarine_bricks' },
  169: { blockId: 'sea_lantern' },
  171: { blockId: 'white_wool', shape: 'carpet' },
  172: { blockId: 'terracotta' },
  173: { blockId: 'black_concrete' },
  174: { blockId: 'packed_ice' },
  201: { blockId: 'purpur_block' },
  206: { blockId: 'end_stone_bricks' },
  213: { blockId: 'magma_block' },
  215: { blockId: 'red_nether_bricks' },
  216: { blockId: 'bone_block' },
  251: { blockId: 'white_concrete' },
};

function parseBracketProps(rawName: string): Record<string, string> {
  const start = rawName.indexOf('[');
  const end = rawName.lastIndexOf(']');
  if (start < 0 || end <= start) return {};
  const out: Record<string, string> = {};
  const body = rawName.slice(start + 1, end);
  for (const part of body.split(',')) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      out[part.slice(0, eq).trim().toLowerCase()] = part.slice(eq + 1).trim().toLowerCase();
    }
  }
  return out;
}

function resolveBaseMaterial(base: string): string {
  if (WOOD_BASES.has(base)) return base === 'pale_oak' ? 'birch_planks' : `${base}_planks`;
  return WALL_AND_SLAB_MAP[base] ?? BLOCK_ALIAS_MAP[base] ?? base;
}

function facingChar(facing?: string): 'n' | 's' | 'e' | 'w' {
  if (facing === 'south') return 's';
  if (facing === 'east') return 'e';
  if (facing === 'west') return 'w';
  return 'n';
}

/**
 * Parses any Minecraft block state string + optional NBT Properties object into a studio blockId
 * AND exact architectural BlockShapeCode (stairs, slabs, glass panes, walls, fences, trapdoors,
 * doors, lanterns, chains, rods, carpets, signs, crossed foliage).
 */
export function parseMinecraftBlockState(
  rawName: string,
  nbtProps?: Record<string, string>
): ParsedBlockState | null {
  const bracketProps = parseBracketProps(rawName);
  const props: Record<string, string> = { ...bracketProps, ...(nbtProps ?? {}) };
  const withoutProps = rawName.split('[')[0].trim().toLowerCase();
  let b = withoutProps.replace(/^minecraft:/, '');
  if (!b || SKIP_EXACT.has(b)) return null;

  if (
    b.endsWith('_button') ||
    b.endsWith('_pressure_plate') ||
    b.endsWith('_head') ||
    b.endsWith('_skull') ||
    b.endsWith('_banner') ||
    b.endsWith('_wall_banner') ||
    b.startsWith('potted_') ||
    b === 'flower_pot' ||
    b === 'decorated_pot' ||
    b === 'bell' ||
    b === 'brewing_stand' ||
    b === 'ladder' ||
    b.endsWith('_coral_fan') ||
    b.endsWith('_coral')
  ) {
    return null;
  }

  b = b.replace(/^waxed_/, '');

  if (b === 'lantern' || b === 'soul_lantern') {
    return { blockId: b, shape: props.hanging === 'true' ? 'lantern_hang' : 'lantern' };
  }
  if (b === 'chain' || b === 'iron_chain') {
    return { blockId: 'chain', shape: 'chain' };
  }
  if (b === 'end_rod') return { blockId: 'end_rod', shape: 'rod' };
  if (b === 'torch' || b === 'wall_torch') return { blockId: 'torch', shape: 'rod' };
  if (b === 'soul_torch' || b === 'soul_wall_torch') return { blockId: 'soul_lantern', shape: 'rod' };
  if (b.endsWith('lightning_rod')) {
    return { blockId: b.includes('oxidized') ? 'oxidized_copper' : 'copper_block', shape: 'rod' };
  }
  if (b === 'candle' || b.endsWith('_candle')) return { blockId: 'glowstone', shape: 'rod' };
  if (b === 'campfire' || b === 'soul_campfire') return { blockId: 'oak_log', shape: 'slab_b' };

  if (b === 'iron_bars') return { blockId: 'iron_bars', shape: 'pane' };
  if (b === 'glass_pane') return { blockId: 'glass', shape: 'pane' };
  if (b.endsWith('_stained_glass_pane')) {
    const glassId = b.replace(/_pane$/, '');
    return { blockId: BLOCK_ALIAS_MAP[glassId] ?? glassId, shape: 'pane' };
  }

  if (b.endsWith('_stairs')) {
    const mat = resolveBaseMaterial(b.replace(/_stairs$/, ''));
    const f = facingChar(props.facing);
    const shape = (props.half === 'top' ? `stair_${f}t` : `stair_${f}`) as BlockShapeCode;
    return { blockId: mat, shape };
  }

  if (b.endsWith('_slab')) {
    const mat = resolveBaseMaterial(b.replace(/_slab$/, ''));
    const st = props.type;
    if (st === 'double') return { blockId: mat, shape: 'cube' };
    return { blockId: mat, shape: st === 'top' ? 'slab_t' : 'slab_b' };
  }

  if (b.endsWith('_wall')) {
    return { blockId: resolveBaseMaterial(b.replace(/_wall$/, '')), shape: 'wall' };
  }

  if (b.endsWith('_fence_gate')) {
    return { blockId: resolveBaseMaterial(b.replace(/_fence_gate$/, '')), shape: 'fence' };
  }
  if (b.endsWith('_fence')) {
    return { blockId: resolveBaseMaterial(b.replace(/_fence$/, '')), shape: 'fence' };
  }

  if (b.endsWith('_trapdoor')) {
    const mat =
      b === 'iron_trapdoor'
        ? 'iron_block'
        : b.endsWith('copper_trapdoor')
          ? 'copper_block'
          : resolveBaseMaterial(b.replace(/_trapdoor$/, ''));
    if (props.open === 'true') {
      return { blockId: mat, shape: `trapdoor_${facingChar(props.facing)}` as BlockShapeCode };
    }
    return { blockId: mat, shape: props.half === 'top' ? 'trapdoor_t' : 'trapdoor_b' };
  }

  if (b.endsWith('_door')) {
    const mat =
      b === 'iron_door'
        ? 'iron_block'
        : b.endsWith('copper_door')
          ? 'copper_block'
          : resolveBaseMaterial(b.replace(/_door$/, ''));
    return { blockId: mat, shape: `door_${facingChar(props.facing)}` as BlockShapeCode };
  }

  if (b.endsWith('_carpet')) {
    if (b === 'moss_carpet') return { blockId: 'moss_block', shape: 'carpet' };
    const wool = `${b.replace(/_carpet$/, '')}_wool`;
    return { blockId: BLOCK_ALIAS_MAP[wool] ?? wool, shape: 'carpet' };
  }
  if (b === 'snow') return { blockId: 'snow_block', shape: 'carpet' };

  if (b.endsWith('_sign') || b.endsWith('_hanging_sign')) {
    const w = b.replace(/_(wall_)?(hanging_)?sign$/, '');
    return { blockId: resolveBaseMaterial(w) || 'spruce_planks', shape: 'sign' };
  }

  if (
    b === 'poppy' ||
    b === 'dandelion' ||
    b === 'blue_orchid' ||
    b === 'allium' ||
    b === 'cornflower' ||
    b === 'oxeye_daisy' ||
    b === 'red_tulip' ||
    b === 'pink_tulip' ||
    b === 'wither_rose' ||
    b === 'torchflower' ||
    b === 'lily_of_the_valley' ||
    b === 'fern' ||
    b === 'short_grass' ||
    b === 'dead_bush' ||
    b === 'red_mushroom' ||
    b === 'brown_mushroom' ||
    b === 'oak_sapling' ||
    b === 'cherry_sapling' ||
    b === 'sugar_cane'
  ) {
    return { blockId: b, shape: 'cross' };
  }

  if (b.endsWith('_bed')) return { blockId: 'red_wool', shape: 'slab_b' };
  if (b.endsWith('_concrete_powder')) b = b.replace(/_powder$/, '');
  if (b.endsWith('_glazed_terracotta') && b !== 'magenta_glazed_terracotta') {
    b = b.replace(/_glazed_terracotta$/, '_terracotta');
  }
  if (b.endsWith('_shulker_box')) b = b.replace(/_shulker_box$/, '_concrete');
  if (b.endsWith('_wood')) {
    const w = b.replace(/_wood$/, '');
    b = w === 'pale_oak' ? 'birch_log' : `${w}_log`;
  }
  if (b.endsWith('_hyphae')) b = `${b.replace(/_hyphae$/, '')}_stem`;

  const mapped = BLOCK_ALIAS_MAP[b] ?? b;
  return { blockId: mapped, shape: 'cube' };
}

/** Backwards-compatible wrapper returning normalized blockId or null. */
export function normalizeMinecraftBlockName(rawName: string): string | null {
  return parseMinecraftBlockState(rawName)?.blockId ?? null;
}

/**
 * Pure helper to move and/or rotate (90° CW around Y) an entire BackgroundBlock[] build,
 * automatically rotating directional shapes (stairs, trapdoors, doors) too!
 */
const SHAPE_ROTATE_CW: Partial<Record<BlockShapeCode, BlockShapeCode>> = {
  stair_n: 'stair_e',
  stair_e: 'stair_s',
  stair_s: 'stair_w',
  stair_w: 'stair_n',
  stair_nt: 'stair_et',
  stair_et: 'stair_st',
  stair_st: 'stair_wt',
  stair_wt: 'stair_nt',
  trapdoor_n: 'trapdoor_e',
  trapdoor_e: 'trapdoor_s',
  trapdoor_s: 'trapdoor_w',
  trapdoor_w: 'trapdoor_n',
  door_n: 'door_e',
  door_e: 'door_s',
  door_s: 'door_w',
  door_w: 'door_n',
};

export function transformBackgroundBlocks(
  blocks: BackgroundBlock[],
  opts: { dx?: number; dy?: number; dz?: number; rotateQuarterTurns?: number }
): BackgroundBlock[] {
  const dx = opts.dx ?? 0;
  const dy = opts.dy ?? 0;
  const dz = opts.dz ?? 0;
  const turns = (((opts.rotateQuarterTurns ?? 0) % 4) + 4) % 4;
  if (dx === 0 && dy === 0 && dz === 0 && turns === 0) return blocks;

  return blocks.map((b) => {
    let nx = b.x;
    let ny = b.y;
    let nz = b.z;
    let shape = b.shape;
    for (let t = 0; t < turns; t++) {
      // 90 deg clockwise around Y: (x, z) -> (-z, x)
      const tx = -nz;
      const tz = nx;
      nx = tx;
      nz = tz;
      if (shape && SHAPE_ROTATE_CW[shape]) {
        shape = SHAPE_ROTATE_CW[shape];
      }
    }
    return {
      ...b,
      x: nx + dx,
      y: ny + dy,
      z: nz + dz,
      ...(shape ? { shape } : {}),
    };
  });
}

/**
 * Snaps a BackgroundBlock[] build vertically so its lowest layer sits at y = -1 (top surface at y = 0.0).
 */
export function groundSnapBackgroundBlocks(blocks: BackgroundBlock[]): BackgroundBlock[] {
  if (blocks.length === 0) return blocks;
  let minY = Infinity;
  for (const b of blocks) {
    if (b.y < minY) minY = b.y;
  }
  const dy = -1 - minY;
  if (dy === 0) return blocks;
  return transformBackgroundBlocks(blocks, { dy });
}

/** Decompresses gzip or zlib bytes using standard Web DecompressionStream (works in modern browsers & Node 18+). */
async function decompressBytes(bytes: Uint8Array, format: 'gzip' | 'deflate'): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream(format);
    const writer = ds.writable.getWriter();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    void writer.write(copy).then(() => writer.close());
    const reader = ds.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  }
  throw new Error('DecompressionStream is not supported in this runtime.');
}

async function maybeDecompressNbt(raw: Uint8Array): Promise<Uint8Array> {
  if (raw.length >= 2 && raw[0] === 0x1f && raw[1] === 0x8b) {
    return decompressBytes(raw, 'gzip');
  }
  if (raw.length >= 2 && raw[0] === 0x78 && (raw[1] === 0x9c || raw[1] === 0xda || raw[1] === 0x01)) {
    return decompressBytes(raw, 'deflate');
  }
  return raw;
}

type NbtValue =
  | number
  | bigint
  | string
  | Uint8Array
  | Int32Array
  | BigInt64Array
  | NbtValue[]
  | { [key: string]: NbtValue };

/** Minimal, zero-dependency Java Edition big-endian binary NBT parser. */
export function parseNbtBuffer(bytes: Uint8Array): { rootName: string; value: Record<string, NbtValue> } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');
  let offset = 0;

  const readByte = () => {
    const v = view.getInt8(offset);
    offset += 1;
    return v;
  };
  const readShort = () => {
    const v = view.getInt16(offset, false);
    offset += 2;
    return v;
  };
  const readInt = () => {
    const v = view.getInt32(offset, false);
    offset += 4;
    return v;
  };
  const readLong = () => {
    const v = view.getBigInt64(offset, false);
    offset += 8;
    return v;
  };
  const readFloat = () => {
    const v = view.getFloat32(offset, false);
    offset += 4;
    return v;
  };
  const readDouble = () => {
    const v = view.getFloat64(offset, false);
    offset += 8;
    return v;
  };
  const readString = () => {
    const len = view.getUint16(offset, false);
    offset += 2;
    const str = decoder.decode(bytes.subarray(offset, offset + len));
    offset += len;
    return str;
  };

  function readTag(tagType: number): NbtValue {
    switch (tagType) {
      case 1:
        return readByte();
      case 2:
        return readShort();
      case 3:
        return readInt();
      case 4:
        return readLong();
      case 5:
        return readFloat();
      case 6:
        return readDouble();
      case 7: {
        const len = readInt();
        const slice = bytes.subarray(offset, offset + len);
        offset += len;
        return slice;
      }
      case 8:
        return readString();
      case 9: {
        const elemType = readByte();
        const len = readInt();
        const arr: NbtValue[] = [];
        for (let i = 0; i < len; i++) {
          arr.push(readTag(elemType));
        }
        return arr;
      }
      case 10: {
        const compound: Record<string, NbtValue> = {};
        while (offset < bytes.length) {
          const nextType = readByte();
          if (nextType === 0) break;
          const key = readString();
          compound[key] = readTag(nextType);
        }
        return compound;
      }
      case 11: {
        const len = readInt();
        const arr = new Int32Array(len);
        for (let i = 0; i < len; i++) arr[i] = readInt();
        return arr;
      }
      case 12: {
        const len = readInt();
        const arr = new BigInt64Array(len);
        for (let i = 0; i < len; i++) arr[i] = readLong();
        return arr;
      }
      default:
        throw new Error(`Unsupported NBT tag type: ${tagType}`);
    }
  }

  const rootType = readByte();
  if (rootType !== 10) {
    throw new Error('Invalid NBT file: root tag is not a Compound.');
  }
  const rootName = readString();
  const value = readTag(10) as Record<string, NbtValue>;
  return { rootName, value };
}

function decodeVarIntArray(bytes: Uint8Array, expectedCount: number): number[] {
  const result: number[] = [];
  let i = 0;
  while (i < bytes.length && result.length < expectedCount) {
    let val = 0;
    let shift = 0;
    while (i < bytes.length) {
      const b = bytes[i++];
      val |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) break;
      shift += 7;
    }
    result.push(val);
  }
  return result;
}

interface RawVoxel {
  x: number;
  y: number;
  z: number;
  blockId: string;
  shape: BlockShapeCode;
}

function extractPropsRecord(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      out[k.toLowerCase()] = String(v).toLowerCase();
    }
  }
  return out;
}

function extractSpongeSchematic(root: Record<string, NbtValue>): {
  voxels: RawVoxel[];
  dims: [number, number, number];
} {
  const container =
    root.Schematic && typeof root.Schematic === 'object' && !Array.isArray(root.Schematic)
      ? (root.Schematic as Record<string, NbtValue>)
      : root;
  const width = Number(container.Width ?? 0);
  const height = Number(container.Height ?? 0);
  const length = Number(container.Length ?? 0);
  if (width <= 0 || height <= 0 || length <= 0) {
    throw new Error('Invalid Sponge schematic dimensions.');
  }
  const blocksNode =
    container.Blocks && typeof container.Blocks === 'object' && !Array.isArray(container.Blocks)
      ? (container.Blocks as Record<string, NbtValue>)
      : container;
  const paletteObj = (blocksNode.Palette ?? container.Palette) as Record<string, NbtValue> | undefined;
  const blockData = (blocksNode.Data ?? container.BlockData) as Uint8Array | undefined;
  if (!paletteObj || !(blockData instanceof Uint8Array)) {
    throw new Error('Missing Palette or BlockData in Sponge .schem file.');
  }
  const idToParsed = new Map<number, ParsedBlockState | null>();
  for (const [name, val] of Object.entries(paletteObj)) {
    idToParsed.set(Number(val), parseMinecraftBlockState(name));
  }
  const total = width * height * length;
  const indices = decodeVarIntArray(blockData, total);
  const voxels: RawVoxel[] = [];
  for (let idx = 0; idx < indices.length; idx++) {
    const parsed = idToParsed.get(indices[idx]);
    if (!parsed) continue;
    const y = Math.floor(idx / (width * length));
    const rem = idx % (width * length);
    const z = Math.floor(rem / width);
    const x = rem % width;
    voxels.push({ x, y, z, blockId: parsed.blockId, shape: parsed.shape });
  }
  return { voxels, dims: [width, height, length] };
}

function extractLitematic(root: Record<string, NbtValue>): {
  voxels: RawVoxel[];
  dims: [number, number, number];
} {
  const regions = root.Regions as Record<string, NbtValue> | undefined;
  if (!regions || typeof regions !== 'object') {
    throw new Error('Missing Regions compound in .litematic file.');
  }
  const voxels: RawVoxel[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (const regionVal of Object.values(regions)) {
    if (!regionVal || typeof regionVal !== 'object' || Array.isArray(regionVal)) continue;
    const reg = regionVal as Record<string, NbtValue>;
    const sizeObj = reg.Size as Record<string, NbtValue> | undefined;
    const posObj = reg.Position as Record<string, NbtValue> | undefined;
    const paletteList = reg.BlockStatePalette as Array<Record<string, NbtValue>> | undefined;
    const blockStates = reg.BlockStates as BigInt64Array | undefined;
    if (!sizeObj || !Array.isArray(paletteList) || !(blockStates instanceof BigInt64Array)) {
      continue;
    }
    const sx = Number(sizeObj.x ?? 0);
    const sy = Number(sizeObj.y ?? 0);
    const sz = Number(sizeObj.z ?? 0);
    const ox = Number(posObj?.x ?? 0);
    const oy = Number(posObj?.y ?? 0);
    const oz = Number(posObj?.z ?? 0);
    const w = Math.abs(sx);
    const h = Math.abs(sy);
    const l = Math.abs(sz);
    const baseX = sx < 0 ? ox + sx + 1 : ox;
    const baseY = sy < 0 ? oy + sy + 1 : oy;
    const baseZ = sz < 0 ? oz + sz + 1 : oz;

    const parsedPalette = paletteList.map((entry) =>
      parseMinecraftBlockState(
        String(entry?.Name ?? 'minecraft:air'),
        extractPropsRecord(entry?.Properties)
      )
    );
    const bits = Math.max(2, Math.ceil(Math.log2(Math.max(2, parsedPalette.length))));
    const mask = (1n << BigInt(bits)) - 1n;
    const total = w * h * l;

    for (let idx = 0; idx < total; idx++) {
      const bitIndex = idx * bits;
      const startLong = Math.floor(bitIndex / 64);
      const startOffset = bitIndex % 64;
      if (startLong >= blockStates.length) break;
      let val: bigint;
      const lo = BigInt.asUintN(64, blockStates[startLong]);
      if (startOffset + bits <= 64) {
        val = (lo >> BigInt(startOffset)) & mask;
      } else {
        const hi =
          startLong + 1 < blockStates.length ? BigInt.asUintN(64, blockStates[startLong + 1]) : 0n;
        val = ((lo >> BigInt(startOffset)) | (hi << BigInt(64 - startOffset))) & mask;
      }
      const parsed = parsedPalette[Number(val)];
      if (!parsed) continue;
      const y = Math.floor(idx / (w * l));
      const rem = idx % (w * l);
      const z = Math.floor(rem / w);
      const x = rem % w;
      const wx = baseX + x;
      const wy = baseY + y;
      const wz = baseZ + z;
      minX = Math.min(minX, wx);
      minY = Math.min(minY, wy);
      minZ = Math.min(minZ, wz);
      maxX = Math.max(maxX, wx);
      maxY = Math.max(maxY, wy);
      maxZ = Math.max(maxZ, wz);
      voxels.push({ x: wx, y: wy, z: wz, blockId: parsed.blockId, shape: parsed.shape });
    }
  }

  const dims: [number, number, number] =
    voxels.length > 0 ? [maxX - minX + 1, maxY - minY + 1, maxZ - minZ + 1] : [0, 0, 0];
  return { voxels, dims };
}

function extractLegacySchematic(root: Record<string, NbtValue>): {
  voxels: RawVoxel[];
  dims: [number, number, number];
} {
  const width = Number(root.Width ?? 0);
  const height = Number(root.Height ?? 0);
  const length = Number(root.Length ?? 0);
  const blocksBytes = root.Blocks as Uint8Array | undefined;
  if (width <= 0 || height <= 0 || length <= 0 || !(blocksBytes instanceof Uint8Array)) {
    throw new Error('Invalid legacy .schematic file.');
  }
  const voxels: RawVoxel[] = [];
  const total = Math.min(blocksBytes.length, width * height * length);
  for (let idx = 0; idx < total; idx++) {
    const numId = blocksBytes[idx] & 0xff;
    if (numId === 0) continue;
    const mapped = LEGACY_MCEDIT_ID_MAP[numId] ?? { blockId: 'stone' };
    const y = Math.floor(idx / (width * length));
    const rem = idx % (width * length);
    const z = Math.floor(rem / width);
    const x = rem % width;
    voxels.push({ x, y, z, blockId: mapped.blockId, shape: mapped.shape ?? 'cube' });
  }
  return { voxels, dims: [width, height, length] };
}

async function extractAnvilRegionMca(bytes: Uint8Array): Promise<{
  voxels: RawVoxel[];
  dims: [number, number, number];
}> {
  if (bytes.length < 8192) {
    throw new Error('Invalid .mca region file (header truncated).');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunkEntries: Array<{ cx: number; cz: number; voxels: RawVoxel[]; score: number }> = [];

  for (let i = 0; i < 1024; i++) {
    const loc = view.getUint32(i * 4, false);
    const sectorOffset = (loc >>> 8) * 4096;
    const sectorCount = loc & 0xff;
    if (sectorOffset === 0 || sectorCount === 0 || sectorOffset + 5 >= bytes.length) continue;
    const len = view.getUint32(sectorOffset, false);
    const compType = bytes[sectorOffset + 4];
    const end = Math.min(bytes.length, sectorOffset + 4 + len);
    const payload = bytes.subarray(sectorOffset + 5, end);
    let rawChunk: Uint8Array;
    try {
      if (compType === 2) rawChunk = await decompressBytes(payload, 'deflate');
      else if (compType === 1) rawChunk = await decompressBytes(payload, 'gzip');
      else continue;
    } catch {
      continue;
    }
    let nbt: Record<string, NbtValue>;
    try {
      nbt = parseNbtBuffer(rawChunk).value;
    } catch {
      continue;
    }
    const cx = Number(nbt.xPos ?? 0);
    const cz = Number(nbt.zPos ?? 0);
    const sections = nbt.sections as Array<Record<string, NbtValue>> | undefined;
    if (!Array.isArray(sections)) continue;
    const chunkVoxels: RawVoxel[] = [];
    const uniqueTypes = new Set<string>();

    for (const sec of sections) {
      const sy = Number(sec.Y ?? 0);
      const bs = sec.block_states as Record<string, NbtValue> | undefined;
      if (!bs) continue;
      const palette = bs.palette as Array<Record<string, NbtValue>> | undefined;
      const data = bs.data as BigInt64Array | undefined;
      if (!Array.isArray(palette) || palette.length === 0) continue;
      const parsedPal = palette.map((p) =>
        parseMinecraftBlockState(
          String(p?.Name ?? 'minecraft:air'),
          extractPropsRecord(p?.Properties)
        )
      );
      const hasArchitectural = parsedPal.some(
        (p) =>
          p &&
          p.blockId !== 'bedrock' &&
          p.blockId !== 'dirt' &&
          p.blockId !== 'grass_block' &&
          p.blockId !== 'stone' &&
          p.blockId !== 'water_block'
      );
      if (!hasArchitectural || !(data instanceof BigInt64Array)) continue;
      const bits = Math.max(4, Math.ceil(Math.log2(parsedPal.length)));
      const perLong = Math.floor(64 / bits);
      const mask = (1n << BigInt(bits)) - 1n;
      for (let idx = 0; idx < 4096; idx++) {
        const longIdx = Math.floor(idx / perLong);
        if (longIdx >= data.length) break;
        const bitOffset = BigInt((idx % perLong) * bits);
        const pIdx = Number((BigInt.asUintN(64, data[longIdx]) >> bitOffset) & mask);
        const parsed = parsedPal[pIdx];
        if (!parsed || parsed.blockId === 'bedrock') continue;
        const lx = idx & 15;
        const lz = (idx >> 4) & 15;
        const ly = (idx >> 8) & 15;
        chunkVoxels.push({
          x: cx * 16 + lx,
          y: sy * 16 + ly,
          z: cz * 16 + lz,
          blockId: parsed.blockId,
          shape: parsed.shape,
        });
        uniqueTypes.add(parsed.blockId);
      }
    }
    if (chunkVoxels.length > 30) {
      chunkEntries.push({
        cx,
        cz,
        voxels: chunkVoxels,
        score: chunkVoxels.length + uniqueTypes.size * 45,
      });
    }
  }

  if (chunkEntries.length === 0) {
    throw new Error('No built Minecraft structures were found inside this .mca region file.');
  }
  chunkEntries.sort((a, b) => b.score - a.score);
  const best = chunkEntries[0];
  const selected = chunkEntries.filter(
    (c) => Math.abs(c.cx - best.cx) <= 2 && Math.abs(c.cz - best.cz) <= 2
  );
  const voxels: RawVoxel[] = [];
  for (const c of selected) {
    for (const v of c.voxels) voxels.push(v);
  }
  return { voxels, dims: [80, 48, 80] };
}

/**
 * Grounds, centers, culls interior occluded solid cubes (preserving all architectural shapes!),
 * and caps huge mega-builds at 24,000 visible blocks (fast with the face-culled shape mesher).
 */
export function finalizeSchematicBlocks(
  rawVoxels: RawVoxel[],
  idPrefix: string,
  maxVisibleBlocks = 24000
): { blocks: BackgroundBlock[]; dimensions: [number, number, number] } {
  if (rawVoxels.length === 0) {
    return { blocks: [], dimensions: [0, 0, 0] };
  }

  let sumX = 0;
  let sumZ = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const v of rawVoxels) {
    sumX += v.x;
    sumZ += v.z;
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
    if (v.z < minZ) minZ = v.z;
    if (v.z > maxZ) maxZ = v.z;
  }

  const centerX = Math.round(sumX / rawVoxels.length);
  const centerZ = Math.round(sumZ / rawVoxels.length);
  const floorY = minY;
  const depth = maxZ - minZ + 1;
  // Place build cleanly right behind the hero stage (0,0,0) without cutting into the build
  const zBias = depth >= 10 ? -Math.min(8, Math.floor(depth * 0.35)) : -3;

  const voxelMap = new Map<string, RawVoxel>();
  for (const v of rawVoxels) {
    const lx = v.x - centerX;
    const ly = v.y - floorY - 1;
    const lz = v.z - centerZ + zBias;
    voxelMap.set(`${lx},${ly},${lz}`, { x: lx, y: ly, z: lz, blockId: v.blockId, shape: v.shape });
  }

  const isOpaqueCube = (x: number, y: number, z: number): boolean => {
    const hit = voxelMap.get(`${x},${y},${z}`);
    return Boolean(hit && hit.shape === 'cube' && !TRANSPARENT_BLOCKS.has(hit.blockId));
  };

  let visible: RawVoxel[] = [];
  for (const cell of voxelMap.values()) {
    if (cell.shape === 'cube' && !TRANSPARENT_BLOCKS.has(cell.blockId)) {
      const hidden =
        isOpaqueCube(cell.x + 1, cell.y, cell.z) &&
        isOpaqueCube(cell.x - 1, cell.y, cell.z) &&
        isOpaqueCube(cell.x, cell.y + 1, cell.z) &&
        isOpaqueCube(cell.x, cell.y - 1, cell.z) &&
        isOpaqueCube(cell.x, cell.y, cell.z + 1) &&
        isOpaqueCube(cell.x, cell.y, cell.z - 1);
      if (hidden) continue;
    }
    visible.push(cell);
  }

  if (visible.length > maxVisibleBlocks) {
    visible.sort((a, b) => {
      const da = a.x * a.x + a.y * a.y * 0.6 + (a.z + 4) * (a.z + 4);
      const db = b.x * b.x + b.y * b.y * 0.6 + (b.z + 4) * (b.z + 4);
      return da - db;
    });
    visible = visible.slice(0, maxVisibleBlocks);
  }

  const blocks: BackgroundBlock[] = visible.map((c, idx) =>
    c.shape === 'cube'
      ? {
          uid: `${idPrefix}-${idx}-${c.x}-${c.y}-${c.z}`,
          blockId: c.blockId,
          x: c.x,
          y: c.y,
          z: c.z,
        }
      : {
          uid: `${idPrefix}-${idx}-${c.x}-${c.y}-${c.z}`,
          blockId: c.blockId,
          shape: c.shape,
          x: c.x,
          y: c.y,
          z: c.z,
        }
  );

  return {
    blocks,
    dimensions: [maxX - minX + 1, maxY - minY + 1, maxZ - minZ + 1],
  };
}

/**
 * Parses a Minecraft `.schem` (Sponge v2/v3), `.litematic` (Litematica), `.schematic` (MCEdit),
 * or `.mca` (Anvil World Region) binary buffer into a ready-to-render BackgroundWorldData set
 * preserving full architectural Minecraft shapes!
 */
export async function parseMinecraftSchematicBuffer(
  buffer: ArrayBuffer | Uint8Array,
  filename: string
): Promise<SchematicImportResult> {
  try {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    const lower = filename.toLowerCase();
    const cleanName =
      filename
        .replace(/\.(litematic|schem|schematic|mca)$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim() || 'Imported Schematic';

    let format: SchematicFormatKind;
    let extracted: { voxels: RawVoxel[]; dims: [number, number, number] };

    if (lower.endsWith('.mca')) {
      format = 'mca';
      extracted = await extractAnvilRegionMca(bytes);
    } else {
      const rawNbt = await maybeDecompressNbt(bytes);
      const { value: root } = parseNbtBuffer(rawNbt);

      if (lower.endsWith('.litematic') || root.Regions) {
        format = 'litematic';
        extracted = extractLitematic(root);
      } else if (
        root.Palette ||
        (root.Schematic && typeof root.Schematic === 'object') ||
        root.BlockData
      ) {
        format = 'schem';
        extracted = extractSpongeSchematic(root);
      } else if (root.Blocks instanceof Uint8Array) {
        format = 'schematic';
        extracted = extractLegacySchematic(root);
      } else {
        return {
          ok: false,
          error: 'Unrecognized schematic structure. Use .schem, .litematic, .schematic, or .mca.',
        };
      }
    }

    if (extracted.voxels.length === 0) {
      return {
        ok: false,
        error: 'No renderable Minecraft blocks were found inside this schematic file.',
      };
    }

    const safePrefix = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24) || 'schem';
    const finalized = finalizeSchematicBlocks(extracted.voxels, `imp_${safePrefix}`);
    const skyPreset: BackgroundSkyPreset = 'minecraft_day';

    const worldData: BackgroundWorldData = {
      format: 'uobg',
      schemaVersion: BACKGROUND_SCHEMA_VERSION,
      name: cleanName,
      skyPreset,
      visible: true,
      blocks: finalized.blocks,
      backdropImage: createDefaultBackdropImage(),
      atmosphere: {
        ...createDefaultAtmosphere(),
        vignette: 0.18,
      },
      netherPortalLit: true,
      netherPortalGlow: 1.3,
      showClouds: true,
      showWorldHorizon: true,
      showSunRays: true,
    };

    return {
      ok: true,
      format,
      name: cleanName,
      totalRawBlocks: extracted.voxels.length,
      visibleBlocks: finalized.blocks.length,
      dimensions: finalized.dimensions,
      worldData,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse Minecraft schematic file.',
    };
  }
}
