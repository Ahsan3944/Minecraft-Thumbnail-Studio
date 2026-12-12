import * as THREE from 'three';
import type { BreakablePropEntity } from '../types/studio';
import { computeMinecraftBoxUVArray, MC_PIXEL } from './minecraftSkinUV';
import { getBlockFaceMaterials, type OfficialTextureLookup } from './assetCatalog';
import {
  mojangTextureUrl,
  OFFICIAL_MOJANG_BIG_SMOKE_URLS,
  OFFICIAL_MOJANG_EXPLOSION_URLS,
  OFFICIAL_MOJANG_GENERIC_SMOKE_URLS,
} from './officialMojangAssets';

export interface BedColorDef {
  id: string;
  name: string;
  blanketMain: string;
  blanketLight: string;
  blanketDark: string;
}

export const BED_COLORS: BedColorDef[] = [
  { id: 'red_bed', name: 'Red Bed', blanketMain: '#B02E26', blanketLight: '#CF3D34', blanketDark: '#82201A' },
  { id: 'orange_bed', name: 'Orange Bed', blanketMain: '#F9801D', blanketLight: '#FB9B4A', blanketDark: '#C55D0D' },
  { id: 'yellow_bed', name: 'Yellow Bed', blanketMain: '#FED83D', blanketLight: '#FEF08A', blanketDark: '#CA9A16' },
  { id: 'lime_bed', name: 'Lime Bed', blanketMain: '#80C71F', blanketLight: '#9EE042', blanketDark: '#5B9112' },
  { id: 'green_bed', name: 'Green Bed', blanketMain: '#5E7C16', blanketLight: '#769B1E', blanketDark: '#41570E' },
  { id: 'cyan_bed', name: 'Cyan Bed', blanketMain: '#169C9C', blanketLight: '#22BDBD', blanketDark: '#0F6F6F' },
  { id: 'light_blue_bed', name: 'Light Blue Bed', blanketMain: '#3AB3DA', blanketLight: '#65CCF0', blanketDark: '#2384A5' },
  { id: 'blue_bed', name: 'Blue Bed', blanketMain: '#3C44AA', blanketLight: '#4F59C7', blanketDark: '#2A3080' },
  { id: 'purple_bed', name: 'Purple Bed', blanketMain: '#8932B8', blanketLight: '#A847DB', blanketDark: '#632187' },
  { id: 'magenta_bed', name: 'Magenta Bed', blanketMain: '#C74EBD', blanketLight: '#DF74D6', blanketDark: '#96318D' },
  { id: 'pink_bed', name: 'Pink Bed', blanketMain: '#F38BAA', blanketLight: '#F9B0C7', blanketDark: '#C86082' },
  { id: 'white_bed', name: 'White Bed', blanketMain: '#E4E7EB', blanketLight: '#F8FAFC', blanketDark: '#B8C0CC' },
  { id: 'light_gray_bed', name: 'Light Gray Bed', blanketMain: '#9D9D97', blanketLight: '#B8B8B2', blanketDark: '#757570' },
  { id: 'gray_bed', name: 'Gray Bed', blanketMain: '#474F52', blanketLight: '#646E72', blanketDark: '#2E3436' },
  { id: 'brown_bed', name: 'Brown Bed', blanketMain: '#835432', blanketLight: '#A06D47', blanketDark: '#5E3A20' },
  { id: 'black_bed', name: 'Black Bed', blanketMain: '#24252A', blanketLight: '#383A42', blanketDark: '#141519' },
];

export function isBedAssetId(assetId: string): boolean {
  return BED_COLORS.some((b) => b.id === assetId);
}

export function getBedColorDef(assetId: string): BedColorDef {
  return BED_COLORS.find((b) => b.id === assetId) ?? BED_COLORS[0];
}

/**
 * Pure conversion between user-facing 0%..100% crack slider and official Minecraft destroy_stage
 * (-1 = intact, 0..9 = official Mojang destroy_stage_0..9).
 */
export function destroyPercentToStage(percent: number): number {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  if (clamped <= 0) return -1;
  return Math.min(9, Math.max(0, Math.floor(((clamped - 1) / 100) * 10)));
}

export function destroyStageToPercent(stage: number): number {
  if (stage < 0) return 0;
  if (stage >= 10) return 100;
  return Math.min(100, (Math.min(9, Math.round(stage)) + 1) * 10);
}

/**
 * Pure TNT blast stage phase classifier (0..100%):
 * - 'intact' (0%)
 * - 'fuse' (1..35%: vanilla flashing primed TNT + official generic_0..7 rising fuse smoke)
 * - 'swell' (36..50%: Mojang PrimedTntRenderer pre-detonation expansion)
 * - 'fireball' (51..75%: official Mojang explosion_0..15 billowing white-grey cloud cluster)
 * - 'smoke' (76..100%: official Mojang big_smoke_0..11 smooth rising Minecraft smoke plume)
 */
export function getTntBlastPhase(
  progress: number
): 'intact' | 'fuse' | 'swell' | 'fireball' | 'smoke' {
  const p = Math.max(0, Math.min(100, progress));
  if (p <= 0) return 'intact';
  if (p <= 35) return 'fuse';
  if (p <= 50) return 'swell';
  if (p <= 75) return 'fireball';
  return 'smoke';
}

/**
 * Exact Mojang Java Edition PrimedTntRenderer swell scale right before detonation (36..50%):
 * `f = clamp((progress - 35) / 15, 0, 1); swell = 1 + f^4 * 0.3`
 */
export function computeVanillaTntScale(progress: number): { xz: number; y: number } {
  const p = Math.max(0, Math.min(100, progress));
  if (p <= 35 || p > 50) return { xz: 1, y: 1 };
  const f = (p - 35) / 15;
  const f2 = f * f;
  const f4 = f2 * f2;
  return {
    xz: 1 + f4 * 0.32,
    y: 1 + f4 * 0.14,
  };
}

/**
 * Maps TNT detonation progress (50..88%) + puff stagger (0..0.22) to Mojang's official
 * `particle/explosion_0..15.png` frame index (returns -1 when a puff is not yet born or already dissipated).
 */
export function getExplosionSpriteFrame(progress: number, staggerOffset = 0): number {
  const start = 50 + staggerOffset * 32;
  const span = 28;
  const localT = (progress - start) / span;
  if (localT < 0 || localT > 1) return -1;
  return Math.min(15, Math.max(0, Math.floor(localT * 16)));
}

/**
 * Maps rising smoke progress (0..1) + stagger to Mojang's official `particle/big_smoke_0..11.png` index.
 */
export function getBigSmokeSpriteFrame(smokeT: number, staggerOffset = 0): number {
  const t = Math.max(0, Math.min(0.999, smokeT * 0.92 + staggerOffset * 0.25));
  return Math.min(11, Math.max(0, Math.floor(t * 12)));
}

/**
 * Maps fuse smoke puff lifetime (0..1) to Mojang's official `particle/generic_0..7.png` index.
 * Real Minecraft SmokeParticle starts fuller (`generic_7`) and thins as it rises (`generic_0`).
 */
export function getFuseSmokeSpriteFrame(lifeT: number): number {
  const clamped = Math.max(0, Math.min(0.999, lifeT));
  return Math.min(7, Math.max(0, 7 - Math.floor(clamped * 8)));
}

// =========================================================================
// Official Mojang Particle Sprite Texture Sequences (explosion, big_smoke, generic)
// =========================================================================

const particleLoadListeners = new Set<() => void>();
let cachedExplosionTextures: THREE.Texture[] | null = null;
let cachedBigSmokeTextures: THREE.Texture[] | null = null;
let cachedGenericSmokeTextures: THREE.Texture[] | null = null;

export function onOfficialParticleLoaded(listener: () => void): () => void {
  particleLoadListeners.add(listener);
  return () => {
    particleLoadListeners.delete(listener);
  };
}

function loadMojangSpriteSequence(urls: readonly string[]): THREE.Texture[] {
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  return urls.map((url) => {
    const tex = loader.load(url, () => {
      tex.needsUpdate = true;
      particleLoadListeners.forEach((cb) => cb());
    });
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

function getMojangExplosionTextures(): THREE.Texture[] {
  if (!cachedExplosionTextures) {
    cachedExplosionTextures = loadMojangSpriteSequence(OFFICIAL_MOJANG_EXPLOSION_URLS);
  }
  return cachedExplosionTextures;
}

function getMojangBigSmokeTextures(): THREE.Texture[] {
  if (!cachedBigSmokeTextures) {
    cachedBigSmokeTextures = loadMojangSpriteSequence(OFFICIAL_MOJANG_BIG_SMOKE_URLS);
  }
  return cachedBigSmokeTextures;
}

function getMojangGenericSmokeTextures(): THREE.Texture[] {
  if (!cachedGenericSmokeTextures) {
    cachedGenericSmokeTextures = loadMojangSpriteSequence(OFFICIAL_MOJANG_GENERIC_SMOKE_URLS);
  }
  return cachedGenericSmokeTextures;
}

// =========================================================================
// Official Minecraft Progressive Block Destroy Stage Textures (0..9)
// =========================================================================

const destroyFallbackCache = new Map<number, THREE.CanvasTexture>();
const officialDestroyCache = new Map<number, THREE.CanvasTexture>();
const officialDestroyLoading = new Set<number>();
const customProcessedDestroyCache = new WeakMap<THREE.Texture, THREE.CanvasTexture>();

const CRACK_BRANCHES: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  [[7, 7], [8, 7], [8, 8], [7, 8]],
  [[7, 6], [6, 5], [5, 5], [4, 4], [3, 3], [2, 3], [1, 2], [0, 1]],
  [[8, 6], [9, 5], [10, 4], [11, 4], [12, 3], [13, 2], [14, 2], [15, 1]],
  [[7, 9], [6, 10], [5, 11], [4, 11], [3, 12], [2, 13], [1, 14], [0, 15]],
  [[8, 9], [9, 10], [10, 10], [11, 11], [12, 12], [13, 13], [14, 14], [15, 15]],
  [[6, 7], [5, 7], [4, 8], [3, 8], [2, 7], [1, 8], [0, 8]],
  [[9, 7], [10, 7], [11, 8], [12, 8], [13, 7], [14, 8], [15, 7]],
  [[7, 5], [7, 4], [8, 3], [7, 2], [8, 1], [7, 0]],
  [[8, 10], [8, 11], [7, 12], [8, 13], [7, 14], [8, 15]],
  [[5, 5], [5, 4], [4, 3], [4, 2], [3, 1]],
  [[10, 5], [11, 6], [12, 6], [13, 5], [14, 5]],
  [[5, 10], [4, 10], [3, 10], [2, 10], [1, 11]],
  [[10, 10], [10, 12], [11, 13], [11, 14], [12, 15]],
  [[6, 4], [6, 2], [5, 1], [4, 0]],
  [[11, 11], [13, 11], [14, 11], [15, 12]],
  [[3, 7], [3, 5], [2, 4], [1, 4]],
];

/**
 * Converts a 16x16 official Mojang `destroy_stage_N.png` into a razor-sharp crisp-pixel
 * Three.js CanvasTexture with exact dark-fissure contrast (no blurry mipmaps, no milky grey haze).
 */
function buildCrispCrackTextureFromImage(
  img: HTMLImageElement | HTMLCanvasElement | ImageBitmap
): THREE.CanvasTexture {
  const w = Math.max(16, ('naturalWidth' in img ? img.naturalWidth : img.width) || 16);
  const h = Math.max(16, ('naturalHeight' in img ? img.naturalHeight : img.height) || 16);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 18) {
      data[i + 3] = 0;
      continue;
    }
    // Mojang's official destroy_stage PNGs store dark fissure cores + mid-grey bevel pixels
    // meant for multiplicative crumbling blend; convert to high-contrast charcoal-black pixel cracks
    // so fractures read crisply on BOTH dark Obsidian AND bright Wool/Red Beds!
    const lum = (data[i] + data[i + 1] + data[i + 2]) / (3 * 255);
    const darkness = 1 - lum;
    const tone = lum < 0.35 ? 6 : lum < 0.65 ? 18 : 34;
    data[i] = tone;
    data[i + 1] = tone;
    data[i + 2] = tone + 3;
    data[i + 3] = Math.min(242, Math.max(96, Math.round(a * (0.72 + darkness * 0.55))));
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Scales BoxGeometry UVs per face by real block dimensions `(widthBlocks, heightBlocks, depthBlocks)`
 * so repeating 16x16 Minecraft crack textures stay 100% 1:1 square pixels on non-cubic props
 * (like 2x0.375x1 Beds) instead of stretching horizontally or squashing vertically!
 */
export function scaleBoxCrackUVs(
  geo: THREE.BoxGeometry,
  widthBlocks: number,
  heightBlocks: number,
  depthBlocks: number
): THREE.BoxGeometry {
  const uv = geo.getAttribute('uv');
  if (!uv) return geo;
  // Three.js BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z (4 vertices each)
  const faceScales: ReadonlyArray<[number, number]> = [
    [depthBlocks, heightBlocks], // +X (right)
    [depthBlocks, heightBlocks], // -X (left)
    [widthBlocks, depthBlocks],  // +Y (top)
    [widthBlocks, depthBlocks],  // -Y (bottom)
    [widthBlocks, heightBlocks], // +Z (front)
    [widthBlocks, heightBlocks], // -Z (back)
  ];
  for (let face = 0; face < 6; face++) {
    const [su, sv] = faceScales[face];
    const base = face * 4;
    for (let v = 0; v < 4; v++) {
      const idx = base + v;
      if (idx < uv.count) {
        uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv);
      }
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export function getDestroyStageTexture(
  stage: number,
  officialLookup?: OfficialTextureLookup | null
): THREE.Texture | null {
  const clamped = Math.round(stage);
  if (clamped < 0 || clamped > 9) return null;

  // 1. Check custom resource pack override first if already loaded with an image
  const packTex = officialLookup?.getBlockTexture?.(`destroy_stage_${clamped}`);
  if (packTex && typeof document !== 'undefined') {
    const existingProcessed = customProcessedDestroyCache.get(packTex);
    if (existingProcessed) return existingProcessed;
    const img = packTex.image as HTMLImageElement | HTMLCanvasElement | undefined;
    if (img && (('naturalWidth' in img && img.naturalWidth > 0) || ('width' in img && img.width > 0))) {
      const processed = buildCrispCrackTextureFromImage(img);
      customProcessedDestroyCache.set(packTex, processed);
      return processed;
    }
  }

  // 2. Direct official Mojang `block/destroy_stage_0..9.png` crisp processed cache
  const cachedOfficial = officialDestroyCache.get(clamped);
  if (cachedOfficial) return cachedOfficial;

  if (typeof document !== 'undefined' && typeof Image !== 'undefined' && !officialDestroyLoading.has(clamped)) {
    officialDestroyLoading.add(clamped);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      officialDestroyLoading.delete(clamped);
      const tex = buildCrispCrackTextureFromImage(img);
      officialDestroyCache.set(clamped, tex);
      particleLoadListeners.forEach((cb) => cb());
    };
    img.onerror = () => {
      officialDestroyLoading.delete(clamped);
    };
    img.src = mojangTextureUrl(`block/destroy_stage_${clamped}.png`);
  }

  // 3. Instant crisp 16x16 pixel fallback while Mojang PNG downloads (~15ms)
  if (typeof document === 'undefined') return null;
  const cached = destroyFallbackCache.get(clamped);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 16, 16);

  const branchCount = Math.min(CRACK_BRANCHES.length, 3 + Math.floor(clamped * 1.45));
  const depthRatio = (clamped + 1) / 10;

  for (let b = 0; b < branchCount; b++) {
    const pts = CRACK_BRANCHES[b];
    const maxPts = Math.max(1, Math.ceil(pts.length * depthRatio));
    for (let i = 0; i < maxPts; i++) {
      const [x, y] = pts[i];
      ctx.fillStyle = clamped >= 7 ? 'rgba(6, 6, 9, 0.94)' : 'rgba(10, 10, 14, 0.86)';
      ctx.fillRect(x, y, 1, 1);
      if (clamped >= 4 && (i + b) % 2 === 0) {
        ctx.fillStyle = 'rgba(12, 12, 16, 0.58)';
        if (x + 1 < 16) ctx.fillRect(x + 1, y, 1, 1);
      }
      if (clamped >= 7 && (i + b) % 3 === 0) {
        ctx.fillStyle = 'rgba(8, 8, 12, 0.72)';
        if (y + 1 < 16) ctx.fillRect(x, y + 1, 1, 1);
      }
    }
  }

  if (clamped >= 6) {
    ctx.fillStyle = 'rgba(6, 6, 9, 0.90)';
    ctx.fillRect(6, 6, 4, 4);
  }
  if (clamped >= 8) {
    ctx.fillStyle = 'rgba(8, 8, 12, 0.80)';
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillRect(2, 2, 2, 2);
    ctx.fillRect(12, 12, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  destroyFallbackCache.set(clamped, tex);
  return tex;
}

// =========================================================================
// Authentic Official Mojang 3D Minecraft Bed (`entity/bed/{color}.png`, 64x64)
// Exact BedRenderer.java Head + Foot + 4-Leg UV layout — zero homemade textures!
// =========================================================================

const officialBedTexCache = new Map<string, THREE.Texture>();
const officialBedLoader = new THREE.TextureLoader();

export function getOfficialBedTexturePath(colorId: string): string {
  const colorKey = colorId.replace(/_bed$/, '') || 'red';
  return `entity/bed/${colorKey}.png`;
}

function getOfficialBedTexture(colorId: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const existing = officialBedTexCache.get(colorId);
  if (existing) return existing;

  const url = mojangTextureUrl(getOfficialBedTexturePath(colorId));
  const tex = officialBedLoader.load(url, (loaded) => {
    loaded.magFilter = THREE.NearestFilter;
    loaded.minFilter = THREE.NearestFilter;
    loaded.generateMipmaps = false;
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.needsUpdate = true;
    particleLoadListeners.forEach((cb) => cb());
  });
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  officialBedTexCache.set(colorId, tex);
  return tex;
}

function buildOfficialBedUvBox(
  wPx: number,
  hPx: number,
  dPx: number,
  u: number,
  v: number
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(wPx * MC_PIXEL, hPx * MC_PIXEL, dPx * MC_PIXEL);
  const uvArr = computeMinecraftBoxUVArray({ u, v, w: wPx, h: hPx, d: dPx }, 64, 64);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  return geo;
}

export function getBedPreviewDataUrl(colorId: string): string {
  return mojangTextureUrl(getOfficialBedTexturePath(colorId));
}

export function build3DMinecraftBedGroup(colorId = 'red_bed'): THREE.Group {
  const group = new THREE.Group();
  group.name = `MinecraftBed_${colorId}`;
  const tex = getOfficialBedTexture(colorId);
  const mat = new THREE.MeshLambertMaterial({
    map: tex ?? undefined,
    color: 0xffffff,
  });

  // Official Mojang BedRenderer Head piece (16x16x6 at UV 0,0, laid flat via -90° X rotation)
  const headMesh = new THREE.Mesh(buildOfficialBedUvBox(16, 16, 6, 0, 0), mat);
  headMesh.rotation.x = -Math.PI / 2;
  headMesh.position.set(0, 6 * MC_PIXEL, -8 * MC_PIXEL);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  group.add(headMesh);

  // Official Mojang BedRenderer Foot piece (16x16x6 at UV 0,22, laid flat via -90° X rotation)
  const footMesh = new THREE.Mesh(buildOfficialBedUvBox(16, 16, 6, 0, 22), mat);
  footMesh.rotation.x = -Math.PI / 2;
  footMesh.position.set(0, 6 * MC_PIXEL, 8 * MC_PIXEL);
  footMesh.castShadow = true;
  footMesh.receiveShadow = true;
  group.add(footMesh);

  // 4 Official Mojang Bed Legs (3x3x3 at UV (50,0), (50,6), (50,12), (50,18))
  const legSpecs: Array<[number, number, number]> = [
    [-6.5 * MC_PIXEL, -14.5 * MC_PIXEL, 0],
    [6.5 * MC_PIXEL, -14.5 * MC_PIXEL, 6],
    [-6.5 * MC_PIXEL, 14.5 * MC_PIXEL, 12],
    [6.5 * MC_PIXEL, 14.5 * MC_PIXEL, 18],
  ];
  for (const [lx, lz, legV] of legSpecs) {
    const leg = new THREE.Mesh(buildOfficialBedUvBox(3, 3, 3, 50, legV), mat);
    leg.position.set(lx, 1.5 * MC_PIXEL, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);
  }

  return group;
}

// =========================================================================
// Breakable Prop (3D Bed, ANY Block 0..100% + Shatter Smoke, & Interactive TNT Blast!)
// =========================================================================

export interface BuiltBreakableProp {
  root: THREE.Group;
  innerShakeGroup: THREE.Group;
  solidBodyGroup: THREE.Group;
  crackMesh: THREE.Mesh;
  debrisGroup: THREE.Group;
  smokeGroup: THREE.Group;
  // TNT-specific interactive explosion visuals
  tntFlashMesh?: THREE.Mesh;
  tntFuseSparksGroup?: THREE.Group;
  tntFireballGroup?: THREE.Group;
  tntBlastLight?: THREE.PointLight;
  dispose: () => void;
}

export function applyDestroyCrackToBlockMesh(
  blockMesh: THREE.Mesh,
  stage: number,
  officialLookup?: OfficialTextureLookup | null
): void {
  const tex = getDestroyStageTexture(stage, officialLookup);
  if (!tex) return;
  const crackMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.05,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const crackMesh = new THREE.Mesh(
    scaleBoxCrackUVs(new THREE.BoxGeometry(1.006, 1.006, 1.006), 1, 1, 1),
    crackMat
  );
  crackMesh.renderOrder = 12;
  crackMesh.userData = { ...blockMesh.userData };
  blockMesh.add(crackMesh);
}

const BLOCK_DEBRIS_COLORS: Record<string, [string, string]> = {
  obsidian: ['#281B3D', '#3B235C'],
  crying_obsidian: ['#281B3D', '#A855F7'],
  diamond_block: ['#4EECE0', '#1AB7AE'],
  diamond_ore: ['#7E838A', '#38E0D2'],
  emerald_block: ['#18C964', '#0F8E47'],
  gold_block: ['#F8CE3B', '#C28A14'],
  iron_block: ['#DCE0E5', '#9CA3AF'],
  netherite_block: ['#4A4349', '#2A252A'],
  tnt: ['#D93D2D', '#EFEFEF'],
  grass_block: ['#79C05A', '#866043'],
  dirt: ['#866043', '#6C4A32'],
  oak_planks: ['#A98751', '#73572C'],
  spruce_planks: ['#725432', '#49331B'],
  cherry_planks: ['#E5B3BC', '#C78E99'],
  white_wool: ['#EAECEF', '#CFD4DC'],
  red_wool: ['#B02E26', '#8E231D'],
  pink_wool: ['#F38BAA', '#D96B8C'],
  blue_wool: ['#3C44AA', '#2A3080'],
  yellow_wool: ['#FED83D', '#D9B11A'],
  end_stone: ['#DDDFA5', '#C2C488'],
  stone: ['#7F8388', '#5E6268'],
  cobblestone: ['#767A81', '#4A4E55'],
  deepslate: ['#4D5057', '#32343A'],
  netherrack: ['#6A2B2B', '#4B1B1B'],
  glowstone: ['#F7CA5E', '#B47922'],
  sculk: ['#0F2933', '#12B5B0'],
};

export function buildBreakablePropGroup(
  prop: BreakablePropEntity,
  officialLookup?: OfficialTextureLookup | null
): BuiltBreakableProp {
  const root = new THREE.Group();
  root.name = `Breakable_${prop.name}`;
  root.position.set(prop.position[0], prop.position[1], prop.position[2]);
  root.rotation.order = 'YXZ';
  root.rotation.set(
    (prop.rotation[0] * Math.PI) / 180,
    (prop.rotation[1] * Math.PI) / 180,
    (prop.rotation[2] * Math.PI) / 180
  );
  root.scale.set(prop.scale[0], prop.scale[1], prop.scale[2]);
  root.visible = prop.visible;
  root.userData = { entityType: 'breakable', propId: prop.id };

  const innerShakeGroup = new THREE.Group();
  root.add(innerShakeGroup);

  const solidBodyGroup = new THREE.Group();
  innerShakeGroup.add(solidBodyGroup);

  const isTnt = prop.kind === 'tnt';
  const isBed = !isTnt && (prop.kind === 'bed' || isBedAssetId(prop.assetId));

  let debrisPrimaryColor = '#B02E26';
  let debrisSecondaryColor = '#E5E7EB';
  let debrisTexA: THREE.Texture | null = null;
  let debrisTexB: THREE.Texture | null = null;
  let debrisTintA = 0xffffff;
  let debrisTintB = 0xffffff;
  let crackGeo: THREE.BoxGeometry;
  let crackCenterY = 0.5;
  const disposables: Array<{ dispose: () => void }> = [];

  if (isBed) {
    const bedDef = getBedColorDef(prop.assetId);
    debrisPrimaryColor = bedDef.blanketMain;
    debrisSecondaryColor = '#9E7744';
    debrisTexA = getOfficialBedTexture(bedDef.id);
    debrisTexB = debrisTexA;
    const bedGroup = build3DMinecraftBedGroup(bedDef.id);
    bedGroup.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.userData = { entityType: 'breakable', propId: prop.id };
      }
    });
    solidBodyGroup.add(bedGroup);
    // Exact 1:1 square pixel crack UVs across the 1x0.375x2 Minecraft Bed mattress!
    crackGeo = scaleBoxCrackUVs(
      new THREE.BoxGeometry(16.16 * MC_PIXEL, 6.16 * MC_PIXEL, 32.16 * MC_PIXEL),
      1,
      6 / 16,
      2
    );
    crackCenterY = 6 * MC_PIXEL;
  } else {
    const blockId = isTnt ? 'tnt' : prop.assetId;
    const mats = getBlockFaceMaterials(blockId, officialLookup);
    const blockGeo = new THREE.BoxGeometry(1, 1, 1);
    disposables.push(blockGeo);
    const blockMesh = new THREE.Mesh(blockGeo, mats);
    blockMesh.position.set(0, 0.5, 0);
    blockMesh.castShadow = true;
    blockMesh.receiveShadow = true;
    blockMesh.userData = { entityType: 'breakable', propId: prop.id };
    solidBodyGroup.add(blockMesh);

    const sideMat = Array.isArray(mats) ? (mats[0] as THREE.MeshLambertMaterial) : (mats as THREE.MeshLambertMaterial);
    const topMat = Array.isArray(mats) ? (mats[2] as THREE.MeshLambertMaterial) : sideMat;
    debrisTexA = sideMat?.map ?? null;
    debrisTexB = topMat?.map ?? debrisTexA;
    debrisTintA = sideMat?.color ? sideMat.color.getHex() : 0xffffff;
    debrisTintB = topMat?.color ? topMat.color.getHex() : 0xffffff;

    const pair = BLOCK_DEBRIS_COLORS[blockId] ?? ['#8A8F96', '#5A5F66'];
    debrisPrimaryColor = pair[0];
    debrisSecondaryColor = pair[1];

    crackGeo = scaleBoxCrackUVs(new THREE.BoxGeometry(1.008, 1.008, 1.008), 1, 1, 1);
    crackCenterY = 0.5;
  }
  disposables.push(crackGeo);

  const initialTex = getDestroyStageTexture(
    prop.destroyStage >= 10 ? 9 : prop.destroyStage,
    officialLookup
  );
  const crackMat = new THREE.MeshBasicMaterial({
    map: initialTex,
    transparent: true,
    alphaTest: 0.05,
    opacity: initialTex ? 1 : 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(crackMat);

  const crackMesh = new THREE.Mesh(crackGeo, crackMat);
  crackMesh.position.set(0, crackCenterY, 0);
  crackMesh.renderOrder = 12;
  crackMesh.visible = !isTnt && prop.destroyStage >= 0 && prop.destroyStage <= 9;
  crackMesh.userData = { entityType: 'breakable', propId: prop.id };
  solidBodyGroup.add(crackMesh);

  // Authentic Minecraft TerrainParticle Textured 4x4 Pixel Debris Chips!
  const debrisGroup = new THREE.Group();
  const chipMatA = new THREE.MeshLambertMaterial(
    debrisTexA && !isTnt
      ? { map: debrisTexA, color: debrisTintA }
      : { color: isTnt ? '#2A2525' : debrisPrimaryColor }
  );
  const chipMatB = new THREE.MeshLambertMaterial(
    debrisTexB && !isTnt
      ? { map: debrisTexB, color: debrisTintB }
      : { color: isTnt ? '#D93D2D' : debrisSecondaryColor }
  );
  disposables.push(chipMatA, chipMatB);

  // Build 8 deterministic 4x4 pixel UV sub-crops so every chip shows crisp actual pixels from the block/bed!
  const chipGeos: THREE.BoxGeometry[] = [];
  for (let variant = 0; variant < 8; variant++) {
    const cg = new THREE.BoxGeometry(0.082, 0.082, 0.082);
    const uv = cg.getAttribute('uv');
    if (uv) {
      let u0: number;
      let v0: number;
      let uw: number;
      let vh: number;
      if (isBed) {
        // Sample 4x4 px patches from official 64x64 entity/bed texture (blanket, pillow, or oak leg)
        const bedPatches: ReadonlyArray<[number, number]> = [
          [8, 30],  // blanket center
          [14, 34], // blanket fold
          [10, 38], // blanket bottom
          [8, 8],   // pillow white
          [14, 12], // pillow edge
          [12, 32], // blanket mid
          [50, 0],  // oak leg wood
          [10, 10], // pillow center
        ];
        const [px, py] = bedPatches[variant % bedPatches.length];
        u0 = px / 64;
        v0 = 1 - (py + 4) / 64;
        uw = 4 / 64;
        vh = 4 / 64;
      } else {
        // Sample 4x4 px patch from 16x16 block texture
        const col = (variant * 3) % 4;
        const row = Math.floor(variant / 2) % 4;
        u0 = col * 0.25;
        v0 = row * 0.25;
        uw = 0.25;
        vh = 0.25;
      }
      for (let k = 0; k < uv.count; k++) {
        uv.setXY(k, u0 + uv.getX(k) * uw, v0 + uv.getY(k) * vh);
      }
      uv.needsUpdate = true;
    }
    chipGeos.push(cg);
    disposables.push(cg);
  }

  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2 + (i % 3) * 0.23;
    const radius = (isBed ? 0.34 : 0.32) + (i % 4) * 0.11;
    const baseY = 0.18 + (i % 6) * 0.14;
    const matChoice = i % 3 === 0 ? chipMatB : chipMatA;
    const chip = new THREE.Mesh(chipGeos[i % chipGeos.length], matChoice);
    chip.position.set(
      Math.cos(angle) * radius,
      baseY,
      Math.sin(angle) * radius * (isBed ? 1.42 : 1.0)
    );
    chip.rotation.set(i * 0.6, i * 0.9, i * 0.4);
    chip.userData = {
      baseAngle: angle,
      baseRadius: radius,
      baseY,
      phase: i * 0.37,
      elevation: 0.35 + ((i * 7) % 10) * 0.12,
      isBed,
      entityType: 'breakable',
      propId: prop.id,
    };
    debrisGroup.add(chip);
  }
  debrisGroup.visible = false;
  root.add(debrisGroup);

  // Official Mojang Rising Smoke Plume Sprites (`particle/big_smoke_0..11.png` — ZERO 3D boxes!)
  const smokeGroup = new THREE.Group();
  const bigSmokeSeq = getMojangBigSmokeTextures();
  const smokeCount = isTnt ? 16 : 10;
  for (let i = 0; i < smokeCount; i++) {
    const shade = isTnt
      ? i % 3 === 0
        ? '#F1F5F9'
        : i % 3 === 1
          ? '#CBD5E1'
          : '#94A3B8'
      : i % 2 === 0
        ? '#F8FAFC'
        : '#CBD5E1';
    const sMat = new THREE.SpriteMaterial({
      map: bigSmokeSeq[0],
      color: new THREE.Color(shade),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      alphaTest: 0.02,
    });
    disposables.push(sMat);
    const puff = new THREE.Sprite(sMat);
    puff.renderOrder = 18;
    const angle = (i / smokeCount) * Math.PI * 2 + (i % 4) * 0.41;
    const dist = i < 3 ? 0.12 + i * 0.08 : 0.22 + (i % 5) * 0.24;
    const lift = 0.35 + (i % 6) * 0.34;
    puff.userData = {
      angle,
      dist,
      lift,
      sizeBase: isTnt ? 0.85 + (i % 4) * 0.3 : 0.62 + (i % 3) * 0.22,
      stagger: (i % 6) * 0.09,
      phase: i * 0.53,
      entityType: 'breakable',
      propId: prop.id,
    };
    smokeGroup.add(puff);
  }
  smokeGroup.visible = false;
  root.add(smokeGroup);

  // TNT-specific official Mojang ignition & explosion visuals (white flash, generic_0..7 fuse smoke, explosion_0..15 billowing clouds + radial poofs)
  let tntFlashMesh: THREE.Mesh | undefined;
  let tntFuseSparksGroup: THREE.Group | undefined;
  let tntFireballGroup: THREE.Group | undefined;
  let tntBlastLight: THREE.PointLight | undefined;

  if (isTnt) {
    const flashGeo = new THREE.BoxGeometry(1.016, 1.016, 1.016);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    disposables.push(flashGeo, flashMat);
    tntFlashMesh = new THREE.Mesh(flashGeo, flashMat);
    tntFlashMesh.position.set(0, 0.5, 0);
    tntFlashMesh.renderOrder = 14;
    tntFlashMesh.userData = { entityType: 'breakable', propId: prop.id };
    solidBodyGroup.add(tntFlashMesh);

    // Authentic Mojang Ignited TNT Fuse Smoke (`particle/generic_0..7.png` rising smoothly from top center)
    const genericSeq = getMojangGenericSmokeTextures();
    tntFuseSparksGroup = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const shade = i % 3 === 0 ? '#E2E8F0' : i % 3 === 1 ? '#CBD5E1' : '#94A3B8';
      const fuseMat = new THREE.SpriteMaterial({
        map: genericSeq[7],
        color: new THREE.Color(shade),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        alphaTest: 0.02,
      });
      disposables.push(fuseMat);
      const sp = new THREE.Sprite(fuseMat);
      sp.renderOrder = 19;
      sp.userData = {
        idx: i,
        angle: (i / 10) * Math.PI * 2,
        drift: 0.05 + (i % 4) * 0.035,
        entityType: 'breakable',
        propId: prop.id,
      };
      tntFuseSparksGroup.add(sp);
    }
    tntFuseSparksGroup.visible = false;
    root.add(tntFuseSparksGroup);

    // Authentic Vanilla Minecraft TNT Explosion Cluster (`particle/explosion_0..15.png` + radial `generic_0..7.png` poofs!)
    const explosionSeq = getMojangExplosionTextures();
    tntFireballGroup = new THREE.Group();

    // 18 official Mojang billowing white-grey `explosion_0..15` clouds (exact Minecraft HugeExplosionParticle look!)
    const explosionPositions: Array<[number, number, number, number, number]> = [
      // [dx, dy, dz, scale, stagger]
      [0.0, 0.72, 0.0, 2.35, 0.0],
      [-0.58, 0.96, 0.25, 1.85, 0.04],
      [0.62, 0.88, 0.22, 1.8, 0.06],
      [0.05, 1.32, -0.18, 1.75, 0.08],
      [-0.36, 0.45, -0.45, 1.65, 0.03],
      [0.42, 0.48, -0.42, 1.6, 0.05],
      [-0.85, 0.62, -0.15, 1.5, 0.11],
      [0.86, 0.66, -0.1, 1.48, 0.12],
      [0.0, 0.52, 0.68, 1.7, 0.02],
      [-0.5, 1.25, -0.35, 1.55, 0.14],
      [0.54, 1.28, 0.32, 1.5, 0.15],
      [-0.22, 0.85, 0.58, 1.65, 0.07],
      [0.28, 0.92, -0.58, 1.6, 0.09],
      [-0.78, 1.12, 0.42, 1.35, 0.17],
      [0.76, 1.14, -0.38, 1.35, 0.18],
      [0.0, 1.62, 0.12, 1.4, 0.16],
      [-0.45, 0.32, 0.48, 1.32, 0.1],
      [0.48, 0.34, 0.45, 1.32, 0.13],
    ];
    explosionPositions.forEach(([dx, dy, dz, sizeBase, stagger], idx) => {
      // Exact Minecraft explosion cloud brightness tint (bright white core -> crisp silver-grey outer clouds)
      const tintVal = idx < 4 ? '#FFFFFF' : idx % 2 === 0 ? '#F3F4F6' : '#E2E8F0';
      const eMat = new THREE.SpriteMaterial({
        map: explosionSeq[0],
        color: new THREE.Color(tintVal),
        transparent: true,
        opacity: 1,
        depthWrite: false,
        alphaTest: 0.02,
      });
      disposables.push(eMat);
      const sp = new THREE.Sprite(eMat);
      sp.renderOrder = 20 + (idx % 4);
      sp.userData = {
        kind: 'explosion',
        dx,
        dy,
        dz,
        sizeBase,
        stagger,
        entityType: 'breakable',
        propId: prop.id,
      };
      tntFireballGroup!.add(sp);
    });

    // 14 outward radial Mojang `generic_0..7.png` shockwave poof sprites (the classic Minecraft blast poof burst!)
    for (let i = 0; i < 14; i++) {
      const pMat = new THREE.SpriteMaterial({
        map: genericSeq[7],
        color: new THREE.Color(i % 2 === 0 ? '#FFFFFF' : '#E5E7EB'),
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        alphaTest: 0.02,
      });
      disposables.push(pMat);
      const poof = new THREE.Sprite(pMat);
      poof.renderOrder = 19;
      const angle = (i / 14) * Math.PI * 2 + (i % 3) * 0.25;
      const elev = ((i % 5) - 1.2) * 0.36;
      poof.userData = {
        kind: 'poof',
        angle,
        elev,
        speedScale: 0.85 + (i % 4) * 0.28,
        sizeBase: 0.48 + (i % 3) * 0.16,
        entityType: 'breakable',
        propId: prop.id,
      };
      tntFireballGroup.add(poof);
    }

    tntFireballGroup.visible = false;
    root.add(tntFireballGroup);

    tntBlastLight = new THREE.PointLight('#FFF7ED', 0, 10, 1.5);
    tntBlastLight.position.set(0, 0.9, 0);
    root.add(tntBlastLight);
  }

  const built: BuiltBreakableProp = {
    root,
    innerShakeGroup,
    solidBodyGroup,
    crackMesh,
    debrisGroup,
    smokeGroup,
    tntFlashMesh,
    tntFuseSparksGroup,
    tntFireballGroup,
    tntBlastLight,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };

  // Apply initial visual state immediately so frozen stills render accurately on first frame
  updateBreakablePropAnimation(built, prop, 0, officialLookup);
  return built;
}

/**
 * Updates live crack stage, full 100% block shatter smoke cloud, OR official Mojang TNT blast timeline:
 * 0% intact -> 1..35% white blink + generic_0..7 fuse smoke -> 36..50% Mojang swell ->
 * 51..75% official explosion_0..15 billowing cloud + poofs -> 76..100% smooth rising big_smoke_0..11 plume!
 */
export function updateBreakablePropAnimation(
  built: BuiltBreakableProp,
  prop: BreakablePropEntity,
  elapsedSec: number,
  officialLookup?: OfficialTextureLookup | null
): void {
  const speed = prop.breakSpeed || 1;

  // =========================================================================
  // BRANCH A: OFFICIAL VANILLA MINECRAFT TNT IGNITION, EXPLOSION & SMOKE
  // =========================================================================
  if (prop.kind === 'tnt') {
    const progress = prop.tntAnimateBlast
      ? (elapsedSec * 22 * speed) % 105
      : Math.max(0, Math.min(100, prop.tntBlastProgress ?? 0));
    const phase = getTntBlastPhase(progress);

    const flashMat = built.tntFlashMesh?.material as THREE.MeshBasicMaterial | undefined;
    // Real Minecraft TNT explosions use official sprite clouds & smoke — never random 3D orange boxes
    built.debrisGroup.visible = false;

    if (phase === 'intact') {
      built.solidBodyGroup.visible = true;
      built.solidBodyGroup.scale.setScalar(1);
      built.innerShakeGroup.position.set(0, 0, 0);
      if (flashMat) flashMat.opacity = 0;
      if (built.tntFuseSparksGroup) built.tntFuseSparksGroup.visible = false;
      if (built.tntFireballGroup) built.tntFireballGroup.visible = false;
      built.smokeGroup.visible = false;
      if (built.tntBlastLight) built.tntBlastLight.intensity = 0;
      return;
    }

    if (phase === 'fuse' || phase === 'swell') {
      built.solidBodyGroup.visible = true;
      if (built.tntFireballGroup) built.tntFireballGroup.visible = false;
      built.smokeGroup.visible = false;

      // Exact Mojang PrimedTntRenderer 5-tick crisp pure-white blink
      const blinkClock = prop.tntAnimateBlast
        ? Math.floor(elapsedSec * (phase === 'swell' ? 12 : 6) * speed)
        : Math.floor(progress / (phase === 'swell' ? 3 : 5));
      const isWhiteTick = blinkClock % 2 === 0;
      if (flashMat) {
        flashMat.opacity = phase === 'swell' ? (isWhiteTick ? 0.92 : 0.35) : isWhiteTick ? 0.82 : 0.0;
      }

      // Exact Mojang pre-detonation swell formula (`1 + f^4 * 0.32`)
      const swellScale = computeVanillaTntScale(progress);
      built.solidBodyGroup.scale.set(swellScale.xz, swellScale.y, swellScale.xz);
      built.innerShakeGroup.position.set(0, 0, 0);

      // Official Mojang `particle/generic_0..7.png` smooth rising fuse smoke trail from top center
      if (built.tntFuseSparksGroup) {
        const genericSeq = getMojangGenericSmokeTextures();
        built.tntFuseSparksGroup.visible = true;
        const swellBoost = phase === 'swell' ? 1.35 : 1.0;
        for (const child of built.tntFuseSparksGroup.children) {
          const sp = child as THREE.Sprite;
          const ud = sp.userData as { idx: number; angle: number; drift: number };
          const lifeT = (progress * 0.045 + elapsedSec * 1.15 * speed + ud.idx * 0.1) % 1;
          const frame = getFuseSmokeSpriteFrame(lifeT);
          const sm = sp.material as THREE.SpriteMaterial;
          if (sm.map !== genericSeq[frame]) {
            sm.map = genericSeq[frame];
            sm.needsUpdate = true;
          }
          const sway = Math.sin(lifeT * Math.PI * 2 + ud.angle) * ud.drift;
          sp.position.set(
            sway,
            1.02 * swellScale.y + lifeT * (0.95 * swellBoost),
            Math.cos(lifeT * Math.PI * 2 + ud.angle) * ud.drift
          );
          const sz = (0.24 + lifeT * 0.24) * swellBoost;
          sp.scale.set(sz, sz, 1);
          sm.opacity = Math.max(0, Math.sin(lifeT * Math.PI) * 0.9);
        }
      }
      if (built.tntBlastLight) {
        built.tntBlastLight.intensity = isWhiteTick ? (phase === 'swell' ? 1.4 : 0.55) : 0.1;
        built.tntBlastLight.color.set('#FFFFFF');
      }
      return;
    }

    // phase === 'fireball' (51..75%) OR 'smoke' (76..100%)
    built.solidBodyGroup.visible = false;
    built.innerShakeGroup.position.set(0, 0, 0);
    if (built.tntFuseSparksGroup) built.tntFuseSparksGroup.visible = false;

    const explosionSeq = getMojangExplosionTextures();
    const genericSeq = getMojangGenericSmokeTextures();
    const bigSmokeSeq = getMojangBigSmokeTextures();

    const blastT = Math.max(0, Math.min(1, (progress - 50) / 50));

    // 1. Official Mojang `explosion_0..15.png` billowing white-grey clouds + radial `generic_0..7.png` poofs
    if (built.tntFireballGroup) {
      let anyCloudVisible = false;
      const expand = 0.72 + Math.min(1, blastT * 1.65) * 0.78;
      for (const child of built.tntFireballGroup.children) {
        const sp = child as THREE.Sprite;
        const sm = sp.material as THREE.SpriteMaterial;
        if (sp.userData.kind === 'explosion') {
          const ud = sp.userData as {
            dx: number;
            dy: number;
            dz: number;
            sizeBase: number;
            stagger: number;
          };
          const frame = getExplosionSpriteFrame(progress, ud.stagger);
          if (frame < 0) {
            sp.visible = false;
          } else {
            sp.visible = true;
            anyCloudVisible = true;
            if (sm.map !== explosionSeq[frame]) {
              sm.map = explosionSeq[frame];
              sm.needsUpdate = true;
            }
            const frameT = frame / 15;
            sp.position.set(
              ud.dx * expand,
              ud.dy + frameT * 0.45,
              ud.dz * expand
            );
            // Classic Minecraft explosion puff pops in full & expands softly as it hollows out
            const sz = ud.sizeBase * (0.78 + frameT * 0.42);
            sp.scale.set(sz, sz, 1);
            sm.opacity = frame >= 12 ? Math.max(0.15, 1 - (frame - 11) * 0.2) : 0.98;
          }
        } else if (sp.userData.kind === 'poof') {
          const ud = sp.userData as {
            angle: number;
            elev: number;
            speedScale: number;
            sizeBase: number;
          };
          const poofT = (progress - 50) / 34;
          if (poofT < 0 || poofT > 1) {
            sp.visible = false;
          } else {
            sp.visible = true;
            anyCloudVisible = true;
            const frame = getFuseSmokeSpriteFrame(poofT);
            if (sm.map !== genericSeq[frame]) {
              sm.map = genericSeq[frame];
              sm.needsUpdate = true;
            }
            const dist = (0.35 + Math.sqrt(poofT) * 1.38) * ud.speedScale;
            sp.position.set(
              Math.cos(ud.angle) * dist,
              Math.max(0.2, 0.65 + ud.elev * dist + poofT * 0.45),
              Math.sin(ud.angle) * dist
            );
            const sz = ud.sizeBase * (0.78 + poofT * 0.52);
            sp.scale.set(sz, sz, 1);
            sm.opacity = Math.max(0, (1 - poofT) * 0.92);
          }
        }
      }
      built.tntFireballGroup.visible = anyCloudVisible;
    }

    // Brief crisp white Minecraft detonation flash light (51..64%)
    if (built.tntBlastLight) {
      const flashFade = Math.max(0, 1 - (progress - 51) / 14);
      built.tntBlastLight.intensity = flashFade * 4.2;
      built.tntBlastLight.color.set('#FFFFFF');
    }

    // 2. Smooth Rising Official Mojang `particle/big_smoke_0..11.png` Smoke Plume (62%..100%)
    const showRisingSmoke = progress >= 62;
    built.smokeGroup.visible = showRisingSmoke;
    if (showRisingSmoke) {
      const smokeT = Math.max(0, Math.min(1, (progress - 62) / 38));
      for (const child of built.smokeGroup.children) {
        const sp = child as THREE.Sprite;
        const sm = sp.material as THREE.SpriteMaterial;
        const ud = sp.userData as {
          angle: number;
          dist: number;
          lift: number;
          sizeBase: number;
          stagger: number;
          phase: number;
        };
        const frame = getBigSmokeSpriteFrame(smokeT, ud.stagger);
        if (sm.map !== bigSmokeSeq[frame]) {
          sm.map = bigSmokeSeq[frame];
          sm.needsUpdate = true;
        }
        const localRise = Math.min(1, smokeT * 1.15 + ud.stagger * 0.35);
        const spread = ud.dist * (0.65 + localRise * 0.95);
        const y = 0.42 + ud.lift * (0.45 + localRise * 1.45);
        sp.position.set(
          Math.cos(ud.angle + localRise * 0.35) * spread,
          y,
          Math.sin(ud.angle + localRise * 0.35) * spread
        );
        const sz = ud.sizeBase * (0.72 + localRise * 0.78);
        sp.scale.set(sz, sz, 1);
        // Smooth fade-in from explosion clouds, lingering softly, fading gently at 100%
        const fadeIn = Math.min(1, smokeT * 3.2);
        const fadeOut = smokeT > 0.78 ? Math.max(0.22, 1 - (smokeT - 0.78) * 3.2) : 1.0;
        sm.opacity = Math.min(0.92, fadeIn * fadeOut * 0.88);
      }
    }
    return;
  }

  // =========================================================================
  // BRANCH B: ANY BLOCK OR 3D BED (0% Intact -> 1..94% Official Cracks -> 95..100% Shattered + Mojang Smoke!)
  // =========================================================================
  let effectiveProgress =
    prop.destroyProgress !== undefined
      ? prop.destroyProgress
      : prop.destroyStage >= 10
        ? 100
        : destroyStageToPercent(prop.destroyStage);

  if (prop.animateBreaking) {
    // Full lifecycle loop: brief intact -> progressive cracks 0..9 -> full shatter & rising smoke cloud!
    const cycle = (elapsedSec * 24 * speed) % 118;
    effectiveProgress = cycle < 8 ? 0 : Math.min(100, ((cycle - 8) / 110) * 100);
  }

  const isShattered = effectiveProgress >= 95 || prop.destroyStage >= 10;
  const effectiveStage = isShattered ? 10 : destroyPercentToStage(effectiveProgress);

  // Solid block/bed hides cleanly when fully shattered (95..100%)
  built.solidBodyGroup.visible = !isShattered;

  const mat = built.crackMesh.material as THREE.MeshBasicMaterial;
  if (effectiveStage < 0 || isShattered) {
    built.crackMesh.visible = false;
  } else {
    const tex = getDestroyStageTexture(effectiveStage, officialLookup);
    if (mat.map !== tex) {
      mat.map = tex;
      mat.opacity = 1;
      mat.needsUpdate = true;
    }
    built.crackMesh.visible = true;
  }

  // Hit-shake while actively mining
  if (prop.animateBreaking && effectiveStage >= 0 && !isShattered) {
    const shakeAmp = 0.012 + (effectiveStage / 9) * 0.02;
    built.innerShakeGroup.position.set(
      Math.sin(elapsedSec * 48) * shakeAmp,
      Math.abs(Math.cos(elapsedSec * 36)) * shakeAmp * 0.6,
      Math.cos(elapsedSec * 44) * shakeAmp
    );
  } else {
    built.innerShakeGroup.position.set(0, 0, 0);
  }

  // Flying Voxel Debris Chips (mining chips during cracking + full burst outward when shattered!)
  const showChips = prop.showParticles && (effectiveStage >= 1 || isShattered);
  built.debrisGroup.visible = showChips;
  if (showChips) {
    const shatterT = isShattered ? Math.max(0.25, (effectiveProgress - 94) / 6) : 0;
    const intensity = isShattered ? 1.0 : (effectiveStage + 1) / 10;
    for (const child of built.debrisGroup.children) {
      const ud = child.userData as {
        baseAngle: number;
        baseRadius: number;
        baseY: number;
        phase: number;
        elevation: number;
        isBed: boolean;
      };
      if (isShattered) {
        const spread = ud.baseRadius * (0.95 + shatterT * 1.45);
        const arcY = Math.max(0.08, ud.baseY + ud.elevation * shatterT * 1.15 - shatterT * shatterT * 0.35);
        child.position.set(
          Math.cos(ud.baseAngle) * spread,
          arcY,
          Math.sin(ud.baseAngle) * spread * (ud.isBed ? 1.5 : 1.0)
        );
        child.rotation.set(ud.phase + shatterT * 4.5, ud.baseAngle + shatterT * 3.2, shatterT * 2.8);
        child.scale.setScalar(1.05 + (ud.phase % 0.45));
      } else {
        const t = prop.animateBreaking
          ? (elapsedSec * 1.9 * speed + ud.phase) % 1
          : 0.35 + (ud.phase % 0.45);
        const spread = ud.baseRadius * (0.82 + t * 0.72 * intensity);
        const arcY = ud.baseY + Math.sin(t * Math.PI) * (0.42 * intensity) - t * t * 0.24;
        child.position.set(
          Math.cos(ud.baseAngle) * spread,
          Math.max(0.06, arcY),
          Math.sin(ud.baseAngle) * spread * (ud.isBed ? 1.55 : 1.0)
        );
        if (prop.animateBreaking) {
          child.rotation.x += 0.08;
          child.rotation.y += 0.06;
        }
        child.scale.setScalar(0.58 + intensity * 0.58);
      }
    }
  }

  // Rising Block Destroy Smoke Cloud (official Mojang big_smoke_0..11 sprites at 85..100%!)
  const smokeVisibility = prop.showParticles && effectiveProgress >= 85;
  built.smokeGroup.visible = smokeVisibility;
  if (smokeVisibility) {
    const bigSmokeSeq = getMojangBigSmokeTextures();
    const puffT = Math.max(0.15, Math.min(1, (effectiveProgress - 85) / 15));
    for (const child of built.smokeGroup.children) {
      const sp = child as THREE.Sprite;
      const sm = sp.material as THREE.SpriteMaterial;
      const ud = sp.userData as {
        angle: number;
        dist: number;
        lift: number;
        sizeBase: number;
        stagger: number;
        phase: number;
      };
      const frame = getBigSmokeSpriteFrame(puffT, ud.stagger);
      if (sm.map !== bigSmokeSeq[frame]) {
        sm.map = bigSmokeSeq[frame];
        sm.needsUpdate = true;
      }
      const spread = ud.dist * (0.45 + puffT * 1.15);
      const y = 0.28 + ud.lift * (0.35 + puffT * 1.15);
      sp.position.set(Math.cos(ud.angle) * spread, y, Math.sin(ud.angle) * spread);
      const sz = ud.sizeBase * (0.55 + puffT * 0.72);
      sp.scale.set(sz, sz, 1);
      sm.opacity = Math.max(0.25, Math.min(0.86, puffT * 0.92));
    }
  }
}
