import * as THREE from 'three';
import type { BackgroundBlock, BlockShapeCode } from '../types/studio';
import { getBlockFaceMaterials, type OfficialTextureLookup } from './assetCatalog';

const TRANSPARENT_BLOCK_IDS = new Set([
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
  'nether_portal',
  'iron_bars',
  'chain',
]);

const EMISSIVE_BLOCK_COLORS: Record<string, number> = {
  lantern: 0xffb347,
  soul_lantern: 0x38e8ff,
  torch: 0xffa73b,
  end_rod: 0xfef3c7,
  glowstone: 0xf59e0b,
  sea_lantern: 0x67e8f9,
  shroomlight: 0xfb923c,
  redstone_lamp: 0xfbbf24,
  copper_bulb: 0xfde047,
  ochre_froglight: 0xfef08a,
  verdant_froglight: 0x86efac,
  pearlescent_froglight: 0xf0abfc,
  magma_block: 0xea580c,
  lava_block: 0xf97316,
  jack_o_lantern: 0xffa030,
  beacon: 0x67e8f9,
};

// Authentic Minecraft directional face shading multipliers
const FACE_SHADE = {
  px: 0.80,
  nx: 0.78,
  py: 1.00,
  ny: 0.62,
  pz: 0.89,
  nz: 0.86,
} as const;

interface GeometryBucket {
  material: THREE.Material;
  isTransparent: boolean;
  isDoubleSided: boolean;
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

function coordKey(x: number, y: number, z: number): number {
  return (x + 2048) * 16777216 + (y + 2048) * 4096 + (z + 2048);
}

function getBucket(
  buckets: Map<string, GeometryBucket>,
  baseMat: THREE.MeshLambertMaterial,
  bucketKey: string,
  opts?: { doubleSided?: boolean; emissiveHex?: number; transparent?: boolean; alphaTest?: number }
): GeometryBucket {
  let b = buckets.get(bucketKey);
  if (b) return b;

  const mat = baseMat.clone();
  mat.vertexColors = true;
  if (opts?.doubleSided) {
    mat.side = THREE.DoubleSide;
  }
  if (opts?.transparent) {
    mat.transparent = true;
    mat.depthWrite = false;
  }
  if (opts?.alphaTest && opts.alphaTest > 0) {
    mat.alphaTest = opts.alphaTest;
    mat.transparent = false;
    mat.depthWrite = true;
  }
  if (opts?.emissiveHex !== undefined) {
    // Self-illuminate the exact official Mojang pixel art via emissiveMap (zero flat-color washout!)
    if (mat.map) {
      mat.emissive = new THREE.Color(0xffffff);
      mat.emissiveMap = mat.map;
      mat.emissiveIntensity = 0.52;
    } else {
      mat.emissive = new THREE.Color(opts.emissiveHex);
      mat.emissiveIntensity = 0.45;
    }
  }

  b = {
    material: mat,
    isTransparent: Boolean(mat.transparent && !mat.depthWrite),
    isDoubleSided: Boolean(opts?.doubleSided),
    positions: [],
    normals: [],
    uvs: [],
    colors: [],
    indices: [],
  };
  buckets.set(bucketKey, b);
  return b;
}

/**
 * Emits a single quad (4 vertices, 2 triangles) with per-vertex shade (directional * AO) into a bucket.
 * Vertex order: v0 (bottom-left), v1 (bottom-right), v2 (top-right), v3 (top-left) CCW looking at the front face.
 */
function pushQuad(
  b: GeometryBucket,
  v0: [number, number, number],
  v1: [number, number, number],
  v2: [number, number, number],
  v3: [number, number, number],
  normal: [number, number, number],
  uv0: [number, number],
  uv1: [number, number],
  uv2: [number, number],
  uv3: [number, number],
  s0: number,
  s1: number,
  s2: number,
  s3: number
): void {
  const baseIdx = b.positions.length / 3;
  b.positions.push(
    v0[0], v0[1], v0[2],
    v1[0], v1[1], v1[2],
    v2[0], v2[1], v2[2],
    v3[0], v3[1], v3[2]
  );
  b.normals.push(
    normal[0], normal[1], normal[2],
    normal[0], normal[1], normal[2],
    normal[0], normal[1], normal[2],
    normal[0], normal[1], normal[2]
  );
  b.uvs.push(
    uv0[0], uv0[1],
    uv1[0], uv1[1],
    uv2[0], uv2[1],
    uv3[0], uv3[1]
  );
  b.colors.push(
    s0, s0, s0,
    s1, s1, s1,
    s2, s2, s2,
    s3, s3, s3
  );
  // Flip quad triangulation along the higher-AO diagonal to prevent AO interpolation artifacts
  if (s0 + s2 > s1 + s3) {
    b.indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  } else {
    b.indices.push(baseIdx + 1, baseIdx + 2, baseIdx + 3, baseIdx + 1, baseIdx + 3, baseIdx);
  }
}

/**
 * Emits an axis-aligned sub-box [x0..x1, y0..y1, z0..z1] inside world voxel (bx, by, bz)
 * with proportional Minecraft pixel UVs and directional face shading.
 */
function pushBox(
  faceBuckets: [GeometryBucket, GeometryBucket, GeometryBucket, GeometryBucket, GeometryBucket, GeometryBucket],
  bx: number,
  by: number,
  bz: number,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  fullBright = false,
  cullMask = 0
): void {
  const ax0 = bx + x0;
  const ay0 = by + y0;
  const az0 = bz + z0;
  const ax1 = bx + x1;
  const ay1 = by + y1;
  const az1 = bz + z1;

  // +X (East, index 0)
  if (!(cullMask & 1)) {
    const s = fullBright ? 1 : FACE_SHADE.px;
    pushQuad(
      faceBuckets[0],
      [ax1, ay0, az1],
      [ax1, ay0, az0],
      [ax1, ay1, az0],
      [ax1, ay1, az1],
      [1, 0, 0],
      [1 - z1, y0],
      [1 - z0, y0],
      [1 - z0, y1],
      [1 - z1, y1],
      s, s, s, s
    );
  }
  // -X (West, index 1)
  if (!(cullMask & 2)) {
    const s = fullBright ? 1 : FACE_SHADE.nx;
    pushQuad(
      faceBuckets[1],
      [ax0, ay0, az0],
      [ax0, ay0, az1],
      [ax0, ay1, az1],
      [ax0, ay1, az0],
      [-1, 0, 0],
      [z0, y0],
      [z1, y0],
      [z1, y1],
      [z0, y1],
      s, s, s, s
    );
  }
  // +Y (Top, index 2)
  if (!(cullMask & 4)) {
    const s = fullBright ? 1 : FACE_SHADE.py;
    pushQuad(
      faceBuckets[2],
      [ax0, ay1, az1],
      [ax1, ay1, az1],
      [ax1, ay1, az0],
      [ax0, ay1, az0],
      [0, 1, 0],
      [x0, 1 - z1],
      [x1, 1 - z1],
      [x1, 1 - z0],
      [x0, 1 - z0],
      s, s, s, s
    );
  }
  // -Y (Bottom, index 3)
  if (!(cullMask & 8)) {
    const s = fullBright ? 1 : FACE_SHADE.ny;
    pushQuad(
      faceBuckets[3],
      [ax0, ay0, az0],
      [ax1, ay0, az0],
      [ax1, ay0, az1],
      [ax0, ay0, az1],
      [0, -1, 0],
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
      s, s, s, s
    );
  }
  // +Z (South, index 4)
  if (!(cullMask & 16)) {
    const s = fullBright ? 1 : FACE_SHADE.pz;
    pushQuad(
      faceBuckets[4],
      [ax0, ay0, az1],
      [ax1, ay0, az1],
      [ax1, ay1, az1],
      [ax0, ay1, az1],
      [0, 0, 1],
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
      s, s, s, s
    );
  }
  // -Z (North, index 5)
  if (!(cullMask & 32)) {
    const s = fullBright ? 1 : FACE_SHADE.nz;
    pushQuad(
      faceBuckets[5],
      [ax1, ay0, az0],
      [ax0, ay0, az0],
      [ax0, ay1, az0],
      [ax1, ay1, az0],
      [0, 0, -1],
      [1 - x1, y0],
      [1 - x0, y0],
      [1 - x0, y1],
      [1 - x1, y1],
      s, s, s, s
    );
  }
}

function calcVertexAO(side1: boolean, side2: boolean, corner: boolean): number {
  if (side1 && side2) return 0.72;
  const occ = (side1 ? 1 : 0) + (side2 ? 1 : 0) + (corner ? 1 : 0);
  if (occ === 0) return 1.0;
  if (occ === 1) return 0.90;
  return 0.80;
}

export interface BatchedMesherStats {
  inputBlocks: number;
  drawCalls: number;
  totalTriangles: number;
  shapedBlocks: number;
}

/**
 * Builds a high-performance, face-culled, Minecraft-accurate 3D voxel group supporting
 * ALL 30 architectural shapes (cubes, stairs, slabs, walls, fences, glass panes, trapdoors,
 * doors, lanterns, chains, end rods, carpets, signs, crossed foliage) with directional shading
 * and smooth 4-corner Ambient Occlusion.
 */
export function buildBatchedMinecraftBlocksGroup(
  blocks: BackgroundBlock[],
  officialLookup?: OfficialTextureLookup | null
): { group: THREE.Group; stats: BatchedMesherStats } {
  const group = new THREE.Group();
  group.name = 'UltraOP_BatchedVoxelWorld';

  // Build spatial occupancy maps for face culling, AO, and auto-connecting walls/fences/panes
  const opaqueCubeSet = new Set<number>();
  const solidOrConnectSet = new Set<number>();
  const shapeAt = new Map<number, BlockShapeCode>();
  const blockIdAt = new Map<number, string>();

  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    const rx = Math.round(blk.x);
    const ry = Math.round(blk.y);
    const rz = Math.round(blk.z);
    const key = coordKey(rx, ry, rz);
    const shape: BlockShapeCode = blk.shape ?? 'cube';
    shapeAt.set(key, shape);
    blockIdAt.set(key, blk.blockId);
    if (shape === 'cube' && !TRANSPARENT_BLOCK_IDS.has(blk.blockId)) {
      opaqueCubeSet.add(key);
    }
    if (shape === 'cube' || shape === 'wall' || shape === 'fence' || shape === 'pane' || shape === 'slab_b' || shape === 'slab_t') {
      solidOrConnectSet.add(key);
    }
  }

  const hasOpaque = (x: number, y: number, z: number) => opaqueCubeSet.has(coordKey(x, y, z));
  const connectsTo = (x: number, y: number, z: number, kind: 'wall' | 'fence' | 'pane'): boolean => {
    const k = coordKey(x, y, z);
    const sh = shapeAt.get(k);
    if (!sh) return false;
    if (sh === 'cube') {
      const bid = blockIdAt.get(k) ?? '';
      return kind === 'pane' ? true : !TRANSPARENT_BLOCK_IDS.has(bid);
    }
    return sh === kind || (kind !== 'pane' && (sh === 'wall' || sh === 'fence'));
  };

  // Cache 6-face material arrays per blockId
  const matCache = new Map<string, THREE.MeshLambertMaterial[]>();
  const buckets = new Map<string, GeometryBucket>();
  const matIdMap = new WeakMap<THREE.Material, number>();
  let nextMatId = 1;
  const getMatUid = (m: THREE.Material): number => {
    let id = matIdMap.get(m);
    if (!id) {
      id = nextMatId++;
      matIdMap.set(m, id);
    }
    return id;
  };

  const resolveFaceBuckets = (
    blockId: string,
    opts?: { doubleSided?: boolean; alphaTest?: number }
  ): [GeometryBucket, GeometryBucket, GeometryBucket, GeometryBucket, GeometryBucket, GeometryBucket] => {
    let mats = matCache.get(blockId);
    if (!mats) {
      mats = getBlockFaceMaterials(blockId, officialLookup);
      matCache.set(blockId, mats);
    }
    const emissiveHex = EMISSIVE_BLOCK_COLORS[blockId];
    const isDouble = Boolean(opts?.doubleSided);
    const alphaTest = opts?.alphaTest ?? 0;
    const isTransparent =
      !alphaTest &&
      (blockId.endsWith('_stained_glass') ||
        blockId === 'tinted_glass' ||
        blockId === 'ice' ||
        blockId === 'water_block' ||
        blockId === 'slime_block');
    const out = new Array<GeometryBucket>(6);
    for (let f = 0; f < 6; f++) {
      const m = mats[f] ?? mats[0];
      const key = `${getMatUid(m)}_${isDouble ? '2s' : '1s'}_${emissiveHex ?? 0}_${alphaTest}`;
      out[f] = getBucket(buckets, m, key, {
        doubleSided: isDouble,
        emissiveHex,
        transparent: isTransparent,
        alphaTest: alphaTest || (blockId === 'glass' || blockId === 'iron_bars' || blockId === 'chain' || blockId.includes('leaves') ? 0.35 : 0),
      });
    }
    return out as [GeometryBucket, GeometryBucket, GeometryBucket, GeometryBucket, GeometryBucket, GeometryBucket];
  };

  let shapedBlocks = 0;

  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    const x = Math.round(blk.x);
    const y = Math.round(blk.y);
    const z = Math.round(blk.z);
    const shape: BlockShapeCode = blk.shape ?? 'cube';
    const fullBright = blk.blockId in EMISSIVE_BLOCK_COLORS;

    if (shape !== 'cube') shapedBlocks++;

    if (shape === 'cube') {
      const fb = resolveFaceBuckets(blk.blockId);
      const isSameTransparent = (nx: number, ny: number, nz: number): boolean => {
        if (!TRANSPARENT_BLOCK_IDS.has(blk.blockId)) return hasOpaque(nx, ny, nz);
        const nb = blockIdAt.get(coordKey(nx, ny, nz));
        return nb === blk.blockId && shapeAt.get(coordKey(nx, ny, nz)) === 'cube';
      };

      // +X face
      if (!isSameTransparent(x + 1, y, z)) {
        const base = fullBright ? 1 : FACE_SHADE.px;
        const ao0 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y - 1, z), hasOpaque(x + 1, y, z + 1), hasOpaque(x + 1, y - 1, z + 1));
        const ao1 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y - 1, z), hasOpaque(x + 1, y, z - 1), hasOpaque(x + 1, y - 1, z - 1));
        const ao2 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y + 1, z), hasOpaque(x + 1, y, z - 1), hasOpaque(x + 1, y + 1, z - 1));
        const ao3 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y + 1, z), hasOpaque(x + 1, y, z + 1), hasOpaque(x + 1, y + 1, z + 1));
        pushQuad(fb[0], [x + 1, y, z + 1], [x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1], base * ao0, base * ao1, base * ao2, base * ao3);
      }
      // -X face
      if (!isSameTransparent(x - 1, y, z)) {
        const base = fullBright ? 1 : FACE_SHADE.nx;
        const ao0 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y - 1, z), hasOpaque(x - 1, y, z - 1), hasOpaque(x - 1, y - 1, z - 1));
        const ao1 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y - 1, z), hasOpaque(x - 1, y, z + 1), hasOpaque(x - 1, y - 1, z + 1));
        const ao2 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y + 1, z), hasOpaque(x - 1, y, z + 1), hasOpaque(x - 1, y + 1, z + 1));
        const ao3 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y + 1, z), hasOpaque(x - 1, y, z - 1), hasOpaque(x - 1, y + 1, z - 1));
        pushQuad(fb[1], [x, y, z], [x, y, z + 1], [x, y + 1, z + 1], [x, y + 1, z], [-1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1], base * ao0, base * ao1, base * ao2, base * ao3);
      }
      // +Y face
      if (!isSameTransparent(x, y + 1, z)) {
        const base = fullBright ? 1 : FACE_SHADE.py;
        const ao0 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y + 1, z), hasOpaque(x, y + 1, z + 1), hasOpaque(x - 1, y + 1, z + 1));
        const ao1 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y + 1, z), hasOpaque(x, y + 1, z + 1), hasOpaque(x + 1, y + 1, z + 1));
        const ao2 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y + 1, z), hasOpaque(x, y + 1, z - 1), hasOpaque(x + 1, y + 1, z - 1));
        const ao3 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y + 1, z), hasOpaque(x, y + 1, z - 1), hasOpaque(x - 1, y + 1, z - 1));
        pushQuad(fb[2], [x, y + 1, z + 1], [x + 1, y + 1, z + 1], [x + 1, y + 1, z], [x, y + 1, z], [0, 1, 0], [0, 0], [1, 0], [1, 1], [0, 1], base * ao0, base * ao1, base * ao2, base * ao3);
      }
      // -Y face
      if (!isSameTransparent(x, y - 1, z)) {
        const base = fullBright ? 1 : FACE_SHADE.ny;
        pushQuad(fb[3], [x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1], [0, -1, 0], [0, 0], [1, 0], [1, 1], [0, 1], base, base, base, base);
      }
      // +Z face
      if (!isSameTransparent(x, y, z + 1)) {
        const base = fullBright ? 1 : FACE_SHADE.pz;
        const ao0 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y, z + 1), hasOpaque(x, y - 1, z + 1), hasOpaque(x - 1, y - 1, z + 1));
        const ao1 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y, z + 1), hasOpaque(x, y - 1, z + 1), hasOpaque(x + 1, y - 1, z + 1));
        const ao2 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y, z + 1), hasOpaque(x, y + 1, z + 1), hasOpaque(x + 1, y + 1, z + 1));
        const ao3 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y, z + 1), hasOpaque(x, y + 1, z + 1), hasOpaque(x - 1, y + 1, z + 1));
        pushQuad(fb[4], [x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1], [0, 0, 1], [0, 0], [1, 0], [1, 1], [0, 1], base * ao0, base * ao1, base * ao2, base * ao3);
      }
      // -Z face
      if (!isSameTransparent(x, y, z - 1)) {
        const base = fullBright ? 1 : FACE_SHADE.nz;
        const ao0 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y, z - 1), hasOpaque(x, y - 1, z - 1), hasOpaque(x + 1, y - 1, z - 1));
        const ao1 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y, z - 1), hasOpaque(x, y - 1, z - 1), hasOpaque(x - 1, y - 1, z - 1));
        const ao2 = fullBright ? 1 : calcVertexAO(hasOpaque(x - 1, y, z - 1), hasOpaque(x, y + 1, z - 1), hasOpaque(x - 1, y + 1, z - 1));
        const ao3 = fullBright ? 1 : calcVertexAO(hasOpaque(x + 1, y, z - 1), hasOpaque(x, y + 1, z - 1), hasOpaque(x + 1, y + 1, z - 1));
        pushQuad(fb[5], [x + 1, y, z], [x, y, z], [x, y + 1, z], [x + 1, y + 1, z], [0, 0, -1], [0, 0], [1, 0], [1, 1], [0, 1], base * ao0, base * ao1, base * ao2, base * ao3);
      }
      continue;
    }

    // Slabs
    if (shape === 'slab_b') {
      const fb = resolveFaceBuckets(blk.blockId);
      pushBox(fb, x, y, z, 0, 0, 0, 1, 0.5, 1, fullBright, hasOpaque(x, y - 1, z) ? 8 : 0);
      continue;
    }
    if (shape === 'slab_t') {
      const fb = resolveFaceBuckets(blk.blockId);
      pushBox(fb, x, y, z, 0, 0.5, 0, 1, 1, 1, fullBright, hasOpaque(x, y + 1, z) ? 4 : 0);
      continue;
    }

    // Stairs (8 orientations: N/S/E/W bottom & top upside-down)
    if (shape.startsWith('stair_')) {
      const fb = resolveFaceBuckets(blk.blockId);
      const isTop = shape.endsWith('t');
      const dir = shape[6]; // 'n' | 's' | 'e' | 'w'
      if (!isTop) {
        // Bottom full slab
        pushBox(fb, x, y, z, 0, 0, 0, 1, 0.5, 1, fullBright, hasOpaque(x, y - 1, z) ? 8 : 0);
        // Upper step on facing side
        if (dir === 'n') pushBox(fb, x, y, z, 0, 0.5, 0, 1, 1, 0.5, fullBright, 8);
        else if (dir === 's') pushBox(fb, x, y, z, 0, 0.5, 0.5, 1, 1, 1, fullBright, 8);
        else if (dir === 'e') pushBox(fb, x, y, z, 0.5, 0.5, 0, 1, 1, 1, fullBright, 8);
        else pushBox(fb, x, y, z, 0, 0.5, 0, 0.5, 1, 1, fullBright, 8);
      } else {
        // Top full slab
        pushBox(fb, x, y, z, 0, 0.5, 0, 1, 1, 1, fullBright, hasOpaque(x, y + 1, z) ? 4 : 0);
        // Lower hanging step on facing side
        if (dir === 'n') pushBox(fb, x, y, z, 0, 0, 0, 1, 0.5, 0.5, fullBright, 4);
        else if (dir === 's') pushBox(fb, x, y, z, 0, 0, 0.5, 1, 0.5, 1, fullBright, 4);
        else if (dir === 'e') pushBox(fb, x, y, z, 0.5, 0, 0, 1, 0.5, 1, fullBright, 4);
        else pushBox(fb, x, y, z, 0, 0, 0, 0.5, 0.5, 1, fullBright, 4);
      }
      continue;
    }

    // Walls (8px pillar + connecting 6px arms)
    if (shape === 'wall') {
      const fb = resolveFaceBuckets(blk.blockId);
      const n = connectsTo(x, y, z - 1, 'wall');
      const s = connectsTo(x, y, z + 1, 'wall');
      const e = connectsTo(x + 1, y, z, 'wall');
      const w = connectsTo(x - 1, y, z, 'wall');
      const isStraightNS = n && s && !e && !w && !solidOrConnectSet.has(coordKey(x, y + 1, z));
      const isStraightEW = e && w && !n && !s && !solidOrConnectSet.has(coordKey(x, y + 1, z));
      if (isStraightNS) {
        pushBox(fb, x, y, z, 5 / 16, 0, 0, 11 / 16, 14 / 16, 1, fullBright);
      } else if (isStraightEW) {
        pushBox(fb, x, y, z, 0, 0, 5 / 16, 1, 14 / 16, 11 / 16, fullBright);
      } else {
        pushBox(fb, x, y, z, 4 / 16, 0, 4 / 16, 12 / 16, 1, 12 / 16, fullBright);
        if (n) pushBox(fb, x, y, z, 5 / 16, 0, 0, 11 / 16, 14 / 16, 4 / 16, fullBright);
        if (s) pushBox(fb, x, y, z, 5 / 16, 0, 12 / 16, 11 / 16, 14 / 16, 1, fullBright);
        if (e) pushBox(fb, x, y, z, 12 / 16, 0, 5 / 16, 1, 14 / 16, 11 / 16, fullBright);
        if (w) pushBox(fb, x, y, z, 0, 0, 5 / 16, 4 / 16, 14 / 16, 11 / 16, fullBright);
      }
      continue;
    }

    // Fences (4px center post + connecting upper/lower 2px rails)
    if (shape === 'fence') {
      const fb = resolveFaceBuckets(blk.blockId);
      pushBox(fb, x, y, z, 6 / 16, 0, 6 / 16, 10 / 16, 1, 10 / 16, fullBright);
      if (connectsTo(x, y, z - 1, 'fence')) {
        pushBox(fb, x, y, z, 7 / 16, 6 / 16, 0, 9 / 16, 9 / 16, 6 / 16, fullBright);
        pushBox(fb, x, y, z, 7 / 16, 12 / 16, 0, 9 / 16, 15 / 16, 6 / 16, fullBright);
      }
      if (connectsTo(x, y, z + 1, 'fence')) {
        pushBox(fb, x, y, z, 7 / 16, 6 / 16, 10 / 16, 9 / 16, 9 / 16, 1, fullBright);
        pushBox(fb, x, y, z, 7 / 16, 12 / 16, 10 / 16, 9 / 16, 15 / 16, 1, fullBright);
      }
      if (connectsTo(x + 1, y, z, 'fence')) {
        pushBox(fb, x, y, z, 10 / 16, 6 / 16, 7 / 16, 1, 9 / 16, 9 / 16, fullBright);
        pushBox(fb, x, y, z, 10 / 16, 12 / 16, 7 / 16, 1, 15 / 16, 9 / 16, fullBright);
      }
      if (connectsTo(x - 1, y, z, 'fence')) {
        pushBox(fb, x, y, z, 0, 6 / 16, 7 / 16, 6 / 16, 9 / 16, 9 / 16, fullBright);
        pushBox(fb, x, y, z, 0, 12 / 16, 7 / 16, 6 / 16, 15 / 16, 9 / 16, fullBright);
      }
      continue;
    }

    // Glass panes & Iron Bars (auto-connecting thin 2px sheets)
    if (shape === 'pane') {
      const fb = resolveFaceBuckets(blk.blockId);
      const n = connectsTo(x, y, z - 1, 'pane');
      const s = connectsTo(x, y, z + 1, 'pane');
      const e = connectsTo(x + 1, y, z, 'pane');
      const w = connectsTo(x - 1, y, z, 'pane');
      if (!n && !s && !e && !w) {
        pushBox(fb, x, y, z, 7 / 16, 0, 7 / 16, 9 / 16, 1, 9 / 16, fullBright);
      } else {
        if (n || s) {
          pushBox(fb, x, y, z, 7 / 16, 0, n ? 0 : 7 / 16, 9 / 16, 1, s ? 1 : 9 / 16, fullBright);
        }
        if (e || w) {
          pushBox(fb, x, y, z, w ? 0 : 7 / 16, 0, 7 / 16, e ? 1 : 9 / 16, 1, 9 / 16, fullBright);
        }
      }
      continue;
    }

    // Trapdoors (3px thin shutters / ledges / awnings)
    if (shape.startsWith('trapdoor_')) {
      const fb = resolveFaceBuckets(blk.blockId);
      const t = 3 / 16;
      if (shape === 'trapdoor_b') pushBox(fb, x, y, z, 0, 0, 0, 1, t, 1, fullBright);
      else if (shape === 'trapdoor_t') pushBox(fb, x, y, z, 0, 1 - t, 0, 1, 1, 1, fullBright);
      else if (shape === 'trapdoor_n') pushBox(fb, x, y, z, 0, 0, 1 - t, 1, 1, 1, fullBright);
      else if (shape === 'trapdoor_s') pushBox(fb, x, y, z, 0, 0, 0, 1, 1, t, fullBright);
      else if (shape === 'trapdoor_e') pushBox(fb, x, y, z, 0, 0, 0, t, 1, 1, fullBright);
      else pushBox(fb, x, y, z, 1 - t, 0, 0, 1, 1, 1, fullBright);
      continue;
    }

    // Doors (3px panels)
    if (shape.startsWith('door_')) {
      const fb = resolveFaceBuckets(blk.blockId);
      const t = 3 / 16;
      if (shape === 'door_n') pushBox(fb, x, y, z, 0, 0, 1 - t, 1, 1, 1, fullBright);
      else if (shape === 'door_s') pushBox(fb, x, y, z, 0, 0, 0, 1, 1, t, fullBright);
      else if (shape === 'door_e') pushBox(fb, x, y, z, 0, 0, 0, t, 1, 1, fullBright);
      else pushBox(fb, x, y, z, 1 - t, 0, 0, 1, 1, 1, fullBright);
      continue;
    }

    // Lanterns (floor standing & hanging with iron cap + glowing body + hanging chain!)
    if (shape === 'lantern' || shape === 'lantern_hang') {
      const fb = resolveFaceBuckets(blk.blockId === 'soul_lantern' ? 'sea_lantern' : 'glowstone');
      const ironFb = resolveFaceBuckets('polished_deepslate');
      const yOff = shape === 'lantern_hang' ? 1 / 16 : 0;
      // Glowing lantern body (6x7px)
      pushBox(fb, x, y, z, 5 / 16, yOff, 5 / 16, 11 / 16, yOff + 7 / 16, 11 / 16, true);
      // Dark iron lantern cap (4x2px)
      pushBox(ironFb, x, y, z, 6 / 16, yOff + 7 / 16, 6 / 16, 10 / 16, yOff + 9 / 16, 10 / 16, false);
      // Thin iron base rim
      pushBox(ironFb, x, y, z, 5 / 16, yOff, 5 / 16, 11 / 16, yOff + 1 / 16, 11 / 16, false);
      if (shape === 'lantern_hang') {
        // Hanging chain link up to ceiling
        pushBox(ironFb, x, y, z, 7.2 / 16, yOff + 9 / 16, 7.2 / 16, 8.8 / 16, 1, 8.8 / 16, false);
      }
      continue;
    }

    // Chains (slim dark vertical metallic post)
    if (shape === 'chain') {
      const fb = resolveFaceBuckets('polished_deepslate');
      pushBox(fb, x, y, z, 6.8 / 16, 0, 6.8 / 16, 9.2 / 16, 1, 9.2 / 16, false);
      continue;
    }

    // Rods (End rods, torches, candles, lightning rods)
    if (shape === 'rod') {
      const matId = blk.blockId === 'end_rod' ? 'quartz_block' : blk.blockId === 'torch' ? 'glowstone' : blk.blockId;
      const fb = resolveFaceBuckets(matId);
      const isGlow = blk.blockId === 'end_rod' || blk.blockId === 'torch' || blk.blockId === 'soul_lantern' || blk.blockId === 'glowstone';
      pushBox(fb, x, y, z, 7 / 16, 0, 7 / 16, 9 / 16, blk.blockId === 'torch' ? 10 / 16 : 1, 9 / 16, isGlow);
      if (blk.blockId === 'end_rod') {
        const baseFb = resolveFaceBuckets('purpur_block');
        pushBox(baseFb, x, y, z, 6 / 16, 0, 6 / 16, 10 / 16, 1.5 / 16, 10 / 16, false);
      }
      continue;
    }

    // Carpets & Snow Layers (1px thin mat)
    if (shape === 'carpet') {
      const fb = resolveFaceBuckets(blk.blockId);
      pushBox(fb, x, y, z, 0, 0, 0, 1, 1 / 16, 1, fullBright, 8);
      continue;
    }

    // Wooden Shop Signs
    if (shape === 'sign') {
      const fb = resolveFaceBuckets(blk.blockId);
      pushBox(fb, x, y, z, 1 / 16, 4 / 16, 7 / 16, 15 / 16, 12 / 16, 9 / 16, false);
      continue;
    }

    // Crossed Foliage & Flowers (double-sided X-quads)
    if (shape === 'cross') {
      const fb = resolveFaceBuckets(blk.blockId, { doubleSided: true, alphaTest: 0.35 });
      const b = fb[0];
      const pad = 0.14;
      pushQuad(
        b,
        [x + pad, y, z + pad],
        [x + 1 - pad, y, z + 1 - pad],
        [x + 1 - pad, y + 0.88, z + 1 - pad],
        [x + pad, y + 0.88, z + pad],
        [0, 1, 0],
        [0, 0], [1, 0], [1, 1], [0, 1],
        0.95, 0.95, 1.0, 1.0
      );
      pushQuad(
        b,
        [x + 1 - pad, y, z + pad],
        [x + pad, y, z + 1 - pad],
        [x + pad, y + 0.88, z + 1 - pad],
        [x + 1 - pad, y + 0.88, z + pad],
        [0, 1, 0],
        [0, 0], [1, 0], [1, 1], [0, 1],
        0.95, 0.95, 1.0, 1.0
      );
      continue;
    }
  }

  let drawCalls = 0;
  let totalTriangles = 0;

  for (const bucket of buckets.values()) {
    if (bucket.indices.length === 0) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(bucket.colors, 3));
    geo.setIndex(bucket.indices);
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(geo, bucket.material);
    mesh.castShadow = !bucket.isTransparent;
    mesh.receiveShadow = true;
    if (bucket.isTransparent) {
      mesh.renderOrder = 4;
    }
    mesh.userData = {
      entityType: 'bgBlock',
      isBackgroundBlock: true,
      isBatchedVoxelMesh: true,
    };
    group.add(mesh);
    drawCalls++;
    totalTriangles += bucket.indices.length / 3;
  }

  group.userData = {
    isBatchedVoxelWorld: true,
    drawCalls,
    totalTriangles,
  };

  return {
    group,
    stats: {
      inputBlocks: blocks.length,
      drawCalls,
      totalTriangles,
      shapedBlocks,
    },
  };
}
