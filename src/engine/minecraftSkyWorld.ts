import * as THREE from 'three';
import type {
  ArmorMaterial,
  ArmyArmorStyle,
  ArmyFormationStyle,
  ArmySkinStyle,
  ArmyWeaponStyle,
  BackgroundSkyPreset,
  EnchantmentSettings,
  PlayerVariant,
} from '../types/studio';
import {
  computeMinecraftBoxUVArray,
  getPlayerUVSpecs,
  MC_PIXEL,
  type BoxUVSpec,
} from './minecraftSkinUV';
import {
  ARMOR_UV_SPECS,
  getOfficialArmorInflate,
  getOfficialArmorLayerTexture,
} from './minecraftArmorTexture';
import { mojangTextureUrl, OFFICIAL_MOJANG_ARMOR_URLS } from './officialMojangAssets';
import {
  buildCatalogAssetMesh,
  getCatalogAssetById,
  type OfficialTextureLookup,
} from './assetCatalog';
import { getBuiltInSkins, POPULAR_YOUTUBER_SKINS } from './proceduralSkins';
import {
  applyEnchantmentOverlayToGroup,
  createEnchantmentGlintMaterial,
} from './enchantmentShader';

export interface SkyWorldPalette {
  zenith: string;
  midSky: string;
  horizon: string;
  nadir: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  cloudColor: string;
  cloudSideTint: string;
  cloudBottomTint: string;
  cloudOpacity: number;
  hasClouds: boolean;
  hasStars: boolean;
  celestial: 'sun' | 'moon' | 'none';
  celestialPos: [number, number, number];
  celestialColor: string;
  celestialGlow: string;
  rayColor?: string;
  rayOpacity?: number;
  horizonStyle:
    | 'overworld'
    | 'forest'
    | 'sunset_peaks'
    | 'night_pines'
    | 'castle_siege'
    | 'ocean_atlantis'
    | 'nether_cliffs'
    | 'end_spires'
    | 'none';
  ambientTint?: string;
}

/**
 * Authentic Minecraft Java Edition sky palettes tuned pixel-accurately to official Mojang worlds:
 * - Overworld Day: crisp #6C9EFF zenith -> #92BFFF mid -> #CBE2FF horizon + pure bright white clouds
 * - Pure White Studio: crisp #FFFFFF clean backdrop with zero fog
 * - Golden Sunset: authentic Minecraft twilight indigo + warm orange solar horizon
 * - Nether Crimson Abyss: authentic Nether Wastes #330808 fog + glowing lava sea + netherrack cliffs
 */
export const SKY_WORLD_PALETTES: Record<BackgroundSkyPreset, SkyWorldPalette> = {
  studio_dark: {
    zenith: '#0E121B',
    midSky: '#131720',
    horizon: '#171C28',
    nadir: '#0B0E15',
    fogColor: '#131720',
    fogNear: 90,
    fogFar: 200,
    cloudColor: '#FFFFFF',
    cloudSideTint: '#EEF4FC',
    cloudBottomTint: '#D8E5F5',
    cloudOpacity: 0,
    hasClouds: false,
    hasStars: false,
    celestial: 'none',
    celestialPos: [0, 60, -70],
    celestialColor: '#FFFFFF',
    celestialGlow: '#FFFFFF',
    horizonStyle: 'none',
  },
  studio_white: {
    zenith: '#FFFFFF',
    midSky: '#FFFFFF',
    horizon: '#FFFFFF',
    nadir: '#FFFFFF',
    fogColor: '#FFFFFF',
    fogNear: 120,
    fogFar: 260,
    cloudColor: '#FFFFFF',
    cloudSideTint: '#FFFFFF',
    cloudBottomTint: '#F8FAFC',
    cloudOpacity: 0,
    hasClouds: false,
    hasStars: false,
    celestial: 'none',
    celestialPos: [0, 60, -70],
    celestialColor: '#FFFFFF',
    celestialGlow: '#FFFFFF',
    horizonStyle: 'none',
  },
  minecraft_day: {
    zenith: '#6A9EFF',
    midSky: '#8FBEFF',
    horizon: '#CBE4FF',
    nadir: '#8BBDF5',
    fogColor: '#C5E0FF',
    fogNear: 52,
    fogFar: 130,
    cloudColor: '#FFFFFF',
    cloudSideTint: '#F2F7FF',
    cloudBottomTint: '#DCE8F8',
    cloudOpacity: 0.96,
    hasClouds: true,
    hasStars: false,
    celestial: 'sun',
    celestialPos: [-30, 52, -78],
    celestialColor: '#FFFFFF',
    celestialGlow: '#FFF7C2',
    rayColor: '#FFFDF0',
    rayOpacity: 0.11,
    horizonStyle: 'overworld',
  },
  minecraft_forest: {
    zenith: '#6298FA',
    midSky: '#88BBFF',
    horizon: '#CDE8FF',
    nadir: '#528048',
    fogColor: '#C4E4F8',
    fogNear: 44,
    fogFar: 118,
    cloudColor: '#FFFFFF',
    cloudSideTint: '#F2F7FF',
    cloudBottomTint: '#DCE8F8',
    cloudOpacity: 0.97,
    hasClouds: true,
    hasStars: false,
    celestial: 'sun',
    celestialPos: [-36, 46, -72],
    celestialColor: '#FFFFFF',
    celestialGlow: '#FEF0A8',
    rayColor: '#FFFBE0',
    rayOpacity: 0.16,
    horizonStyle: 'forest',
  },
  minecraft_sunset: {
    zenith: '#1B2858',
    midSky: '#7D4B7A',
    horizon: '#F59352',
    nadir: '#4A2438',
    fogColor: '#DF8854',
    fogNear: 44,
    fogFar: 118,
    cloudColor: '#FFF0DF',
    cloudSideTint: '#F7C6A2',
    cloudBottomTint: '#D8967B',
    cloudOpacity: 0.94,
    hasClouds: true,
    hasStars: true,
    celestial: 'sun',
    celestialPos: [22, 17, -84],
    celestialColor: '#FFF6D6',
    celestialGlow: '#FF9B42',
    rayColor: '#FFD699',
    rayOpacity: 0.15,
    horizonStyle: 'sunset_peaks',
  },
  minecraft_night: {
    zenith: '#020510',
    midSky: '#070F24',
    horizon: '#122242',
    nadir: '#02040A',
    fogColor: '#0D182F',
    fogNear: 38,
    fogFar: 106,
    cloudColor: '#566C92',
    cloudSideTint: '#415375',
    cloudBottomTint: '#2E3C57',
    cloudOpacity: 0.56,
    hasClouds: true,
    hasStars: true,
    celestial: 'moon',
    celestialPos: [28, 50, -78],
    celestialColor: '#F8FAFC',
    celestialGlow: '#93C5FD',
    horizonStyle: 'night_pines',
  },
  minecraft_storm: {
    zenith: '#21313B',
    midSky: '#3E5561',
    horizon: '#7F969E',
    nadir: '#1D2930',
    fogColor: '#5E757E',
    fogNear: 44,
    fogFar: 116,
    cloudColor: '#8B9FA8',
    cloudSideTint: '#6F848E',
    cloudBottomTint: '#556871',
    cloudOpacity: 0.9,
    hasClouds: true,
    hasStars: false,
    celestial: 'none',
    celestialPos: [0, 32, -84],
    celestialColor: '#D6ECEF',
    celestialGlow: '#9CC0C7',
    rayColor: '#DCF1F5',
    rayOpacity: 0.08,
    horizonStyle: 'castle_siege',
  },
  minecraft_ocean: {
    zenith: '#0E9EC0',
    midSky: '#096585',
    horizon: '#063C5A',
    nadir: '#031C2E',
    fogColor: '#074463',
    fogNear: 26,
    fogFar: 90,
    cloudColor: '#38BDF8',
    cloudSideTint: '#0EA5E9',
    cloudBottomTint: '#0369A1',
    cloudOpacity: 0,
    hasClouds: false,
    hasStars: false,
    celestial: 'sun',
    celestialPos: [0, 62, -64],
    celestialColor: '#CCFBF1',
    celestialGlow: '#22D3EE',
    rayColor: '#7CECF9',
    rayOpacity: 0.18,
    horizonStyle: 'ocean_atlantis',
  },
  nether: {
    zenith: '#260707',
    midSky: '#3F0C0A',
    horizon: '#781D11',
    nadir: '#4A120A',
    fogColor: '#48100C',
    fogNear: 30,
    fogFar: 96,
    cloudColor: '#7C2D12',
    cloudSideTint: '#63220E',
    cloudBottomTint: '#4A1809',
    cloudOpacity: 0,
    hasClouds: false,
    hasStars: false,
    celestial: 'none',
    celestialPos: [0, 22, -80],
    celestialColor: '#FB923C',
    celestialGlow: '#EA580C',
    horizonStyle: 'nether_cliffs',
  },
  end: {
    zenith: '#0A0614',
    midSky: '#140B24',
    horizon: '#22133B',
    nadir: '#06030D',
    fogColor: '#160C28',
    fogNear: 38,
    fogFar: 108,
    cloudColor: '#7E22CE',
    cloudSideTint: '#6B21A8',
    cloudBottomTint: '#581C87',
    cloudOpacity: 0,
    hasClouds: false,
    hasStars: true,
    celestial: 'none',
    celestialPos: [0, 50, -80],
    celestialColor: '#D8B4FE',
    celestialGlow: '#9333EA',
    horizonStyle: 'end_spires',
  },
  transparent: {
    zenith: '#000000',
    midSky: '#000000',
    horizon: '#000000',
    nadir: '#000000',
    fogColor: '#000000',
    fogNear: 90,
    fogFar: 200,
    cloudColor: '#FFFFFF',
    cloudSideTint: '#E2E8F0',
    cloudBottomTint: '#CBD5E1',
    cloudOpacity: 0,
    hasClouds: false,
    hasStars: false,
    celestial: 'none',
    celestialPos: [0, 60, -70],
    celestialColor: '#FFFFFF',
    celestialGlow: '#FFFFFF',
    horizonStyle: 'none',
  },
};

export interface SkyWorldBuildOptions {
  showClouds?: boolean;
  showWorldHorizon?: boolean;
  showSunRays?: boolean;
}

export interface BuiltSkyWorld {
  group: THREE.Group;
  fog: THREE.Fog | null;
  dispose: () => void;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function disableRaycastRecursively(obj: THREE.Object3D) {
  obj.traverse((child) => {
    child.raycast = () => {};
    child.userData.isSkyWorld = true;
  });
}

// ---------------------------------------------------------------------------
// Live Official Mojang Texture Cache for Sky Worlds, Voxel Horizons & Army
// (Zero glTexSubImage2D errors: draws loaded PNG into fixed CanvasTexture!)
// ---------------------------------------------------------------------------

const skyTexListeners = new Set<() => void>();
const mojangWorldTexCache = new Map<string, THREE.CanvasTexture>();
const mojangWorldTexLoading = new Set<string>();
const mojangArmorImgCache = new Map<string, HTMLImageElement>();
const mojangArmorImgLoading = new Set<string>();
const armySkinTexCache = new Map<string, THREE.CanvasTexture>();
const armySkinTexLoading = new Set<string>();

export function onSkyWorldTextureLoaded(listener: () => void): () => void {
  skyTexListeners.add(listener);
  return () => {
    skyTexListeners.delete(listener);
  };
}

function notifySkyWorldTextureLoaded() {
  skyTexListeners.forEach((fn) => fn());
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function drawPixelFallback(
  ctx: CanvasRenderingContext2D,
  size: number,
  baseHex: string,
  accentHex: string,
  seed: number,
  pattern: 'noise' | 'bricks' | 'grass_side' | 'log' | 'leaves' | 'lava' = 'noise'
) {
  const rand = mulberry32(seed);
  const [br, bg, bb] = hexToRgbTuple(baseHex);
  const [ar, ag, ab] = hexToRgbTuple(accentHex);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = rand();
      let r = br;
      let g = bg;
      let b = bb;
      if (pattern === 'grass_side') {
        const grassDepth = 3 + ((x * 7 + 3) % 3);
        if (y < grassDepth) {
          r = ar;
          g = ag;
          b = ab;
        }
      } else if (pattern === 'log') {
        if (x % 3 === 0 || n > 0.78) {
          r = ar;
          g = ag;
          b = ab;
        }
      } else if (pattern === 'leaves') {
        if (n < 0.36) {
          r = ar;
          g = ag;
          b = ab;
        }
      } else if (pattern === 'lava') {
        const wave = Math.sin((x + y * 0.6) * 0.8) * 0.5 + 0.5;
        if (wave > 0.62 || n > 0.8) {
          r = ar;
          g = ag;
          b = ab;
        }
      } else if (n > 0.72) {
        r = Math.round(br * 0.75 + ar * 0.25);
        g = Math.round(bg * 0.75 + ag * 0.25);
        b = Math.round(bb * 0.75 + ab * 0.25);
      }
      const jitter = Math.round((n - 0.5) * 18);
      ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + jitter))},${Math.max(0, Math.min(255, g + jitter))},${Math.max(0, Math.min(255, b + jitter))})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  if (pattern === 'bricks') {
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 7, size, 1);
    ctx.fillRect(0, 15, size, 1);
    ctx.fillRect(7, 0, 1, 8);
    ctx.fillRect(15, 0, 1, 8);
    ctx.fillRect(3, 8, 1, 8);
    ctx.fillRect(11, 8, 1, 8);
  }
}

interface MojangBlockTexSpec {
  mojangPath: string;
  baseHex: string;
  accentHex: string;
  pattern?: 'noise' | 'bricks' | 'grass_side' | 'log' | 'leaves' | 'lava';
  biomeTint?: string;
  overlayMojangPath?: string;
  overlayTint?: string;
}

const WORLD_BLOCK_TEX_SPECS: Record<string, MojangBlockTexSpec> = {
  grass_top: {
    mojangPath: 'block/grass_block_top.png',
    baseHex: '#73B852',
    accentHex: '#5FA13F',
    biomeTint: '#79C05A',
  },
  grass_top_forest: {
    mojangPath: 'block/grass_block_top.png',
    baseHex: '#5FA642',
    accentHex: '#4E8F35',
    biomeTint: '#62A844',
  },
  grass_top_sunset: {
    mojangPath: 'block/grass_block_top.png',
    baseHex: '#6A8F44',
    accentHex: '#567536',
    biomeTint: '#73994B',
  },
  grass_top_night: {
    mojangPath: 'block/grass_block_top.png',
    baseHex: '#355A31',
    accentHex: '#284526',
    biomeTint: '#3D6938',
  },
  grass_side: {
    mojangPath: 'block/grass_block_side.png',
    baseHex: '#866043',
    accentHex: '#73B852',
    pattern: 'grass_side',
    overlayMojangPath: 'block/grass_block_side_overlay.png',
    overlayTint: '#79C05A',
  },
  dirt: {
    mojangPath: 'block/dirt.png',
    baseHex: '#866043',
    accentHex: '#6B4B33',
  },
  stone: {
    mojangPath: 'block/stone.png',
    baseHex: '#7D7D7D',
    accentHex: '#686868',
  },
  cobblestone: {
    mojangPath: 'block/cobblestone.png',
    baseHex: '#7A7A7A',
    accentHex: '#555555',
    pattern: 'bricks',
  },
  stone_bricks: {
    mojangPath: 'block/stone_bricks.png',
    baseHex: '#7D7D7D',
    accentHex: '#575757',
    pattern: 'bricks',
  },
  mossy_stone_bricks: {
    mojangPath: 'block/mossy_stone_bricks.png',
    baseHex: '#737969',
    accentHex: '#4D6B3C',
    pattern: 'bricks',
  },
  cracked_stone_bricks: {
    mojangPath: 'block/cracked_stone_bricks.png',
    baseHex: '#757575',
    accentHex: '#494949',
    pattern: 'bricks',
  },
  deepslate_tiles: {
    mojangPath: 'block/deepslate_tiles.png',
    baseHex: '#37373D',
    accentHex: '#25252A',
    pattern: 'bricks',
  },
  gold_block: {
    mojangPath: 'block/gold_block.png',
    baseHex: '#F9D849',
    accentHex: '#D89B21',
  },
  spruce_planks: {
    mojangPath: 'block/spruce_planks.png',
    baseHex: '#6F5031',
    accentHex: '#533A22',
    pattern: 'bricks',
  },
  oak_log: {
    mojangPath: 'block/oak_log.png',
    baseHex: '#6D5533',
    accentHex: '#4D3B21',
    pattern: 'log',
  },
  oak_leaves: {
    mojangPath: 'block/oak_leaves.png',
    baseHex: '#559E31',
    accentHex: '#3E7C22',
    pattern: 'leaves',
    biomeTint: '#59AE30',
  },
  spruce_leaves: {
    mojangPath: 'block/spruce_leaves.png',
    baseHex: '#436E45',
    accentHex: '#2F5232',
    pattern: 'leaves',
    biomeTint: '#558756',
  },
  netherrack: {
    mojangPath: 'block/netherrack.png',
    baseHex: '#692727',
    accentHex: '#4E1A1A',
  },
  nether_bricks: {
    mojangPath: 'block/nether_bricks.png',
    baseHex: '#30171B',
    accentHex: '#1D0D10',
    pattern: 'bricks',
  },
  basalt_side: {
    mojangPath: 'block/basalt_side.png',
    baseHex: '#4B4B52',
    accentHex: '#323238',
    pattern: 'log',
  },
  glowstone: {
    mojangPath: 'block/glowstone.png',
    baseHex: '#F5C469',
    accentHex: '#B8742D',
  },
  lava_still: {
    mojangPath: 'block/lava_still.png',
    baseHex: '#D95312',
    accentHex: '#FCA828',
    pattern: 'lava',
  },
  obsidian: {
    mojangPath: 'block/obsidian.png',
    baseHex: '#161024',
    accentHex: '#372357',
  },
  end_stone: {
    mojangPath: 'block/end_stone.png',
    baseHex: '#DCDE9E',
    accentHex: '#B5B878',
  },
  bedrock: {
    mojangPath: 'block/bedrock.png',
    baseHex: '#555555',
    accentHex: '#2D2D2D',
  },
  prismarine_bricks: {
    mojangPath: 'block/prismarine_bricks.png',
    baseHex: '#5CA596',
    accentHex: '#3F7D72',
    pattern: 'bricks',
  },
  dark_prismarine: {
    mojangPath: 'block/dark_prismarine.png',
    baseHex: '#325C52',
    accentHex: '#203E37',
    pattern: 'bricks',
  },
  sea_lantern: {
    mojangPath: 'block/sea_lantern.png',
    baseHex: '#B9E8DE',
    accentHex: '#7CC7BE',
  },
  sand: {
    mojangPath: 'block/sand.png',
    baseHex: '#DBD3A0',
    accentHex: '#C2B783',
  },
  kelp: {
    mojangPath: 'block/kelp.png',
    baseHex: '#3C7E2B',
    accentHex: '#2A5E1E',
    pattern: 'leaves',
  },
};

function applyBiomeTintToCanvas(ctx: CanvasRenderingContext2D, size: number, tintHex: string) {
  const [tr, tg, tb] = hexToRgbTuple(tintHex);
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    d[i] = Math.round((d[i] * tr) / 255);
    d[i + 1] = Math.round((d[i + 1] * tg) / 255);
    d[i + 2] = Math.round((d[i + 2] * tb) / 255);
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Returns a cached crisp 16x16 official Mojang block CanvasTexture.
 * Immediately populated with a pixel-faithful fallback, then hot-swapped in-place
 * with the genuine vanilla Mojang PNG from /api/mojang/texture (including top-frame cropping
 * for animated strips like lava_still.png and authentic biome tinting for grass/leaves!).
 */
export function getMojangWorldBlockTexture(
  key: string,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const spec = WORLD_BLOCK_TEX_SPECS[key] ?? WORLD_BLOCK_TEX_SPECS.stone;
  const cacheKey = `${key}:${repeatX}x${repeatY}`;
  const existing = mojangWorldTexCache.get(cacheKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  let seed = 17;
  for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) | 0;
  drawPixelFallback(ctx, 16, spec.baseHex, spec.accentHex, seed, spec.pattern ?? 'noise');

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  mojangWorldTexCache.set(cacheKey, tex);

  // Fetch genuine Mojang 1.21 texture asynchronously and repaint canvas in-place
  if (typeof window !== 'undefined' && typeof Image !== 'undefined' && !mojangWorldTexLoading.has(cacheKey)) {
    mojangWorldTexLoading.add(cacheKey);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const tileW = Math.min(img.naturalWidth || 16, 16);
        const tileH = Math.min(img.naturalHeight || 16, tileW); // crop frame 0 of animated strips like lava_still.png!
        ctx.clearRect(0, 0, 16, 16);
        // For opaque leaves in distant voxel chunks, fill dark leaf backdrop before drawing official leaves PNG
        if (spec.pattern === 'leaves') {
          ctx.fillStyle = spec.accentHex;
          ctx.fillRect(0, 0, 16, 16);
        }
        ctx.drawImage(img, 0, 0, tileW, tileH, 0, 0, 16, 16);
        if (spec.biomeTint) {
          applyBiomeTintToCanvas(ctx, 16, spec.biomeTint);
        }
        tex.needsUpdate = true;
        notifySkyWorldTextureLoaded();

        // Optional grass_block_side_overlay.png tinted biome-green on top of dirt side!
        if (spec.overlayMojangPath && spec.overlayTint) {
          const ov = new Image();
          ov.crossOrigin = 'anonymous';
          ov.onload = () => {
            try {
              const tmp = document.createElement('canvas');
              tmp.width = 16;
              tmp.height = 16;
              const tctx = tmp.getContext('2d');
              if (tctx) {
                tctx.imageSmoothingEnabled = false;
                tctx.drawImage(ov, 0, 0, 16, 16);
                applyBiomeTintToCanvas(tctx, 16, spec.overlayTint!);
                ctx.drawImage(tmp, 0, 0);
                tex.needsUpdate = true;
                notifySkyWorldTextureLoaded();
              }
            } catch {
              // Ignore overlay draw failure
            }
          };
          ov.src = mojangTextureUrl(spec.overlayMojangPath);
        }
      } catch {
        // Keep pixel fallback cleanly
      }
    };
    img.src = mojangTextureUrl(spec.mojangPath);
  }

  return tex;
}

function getMojangEnvTexture(kind: 'sun' | 'moon' | 'end_sky'): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cacheKey = `env:${kind}`;
  const cached = mojangWorldTexCache.get(cacheKey);
  if (cached) return cached;

  const size = kind === 'end_sky' ? 128 : 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  if (kind === 'sun') {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = 'rgba(255, 226, 130, 0.25)';
    ctx.fillRect(6, 6, 20, 20);
    ctx.fillStyle = '#FFF5BA';
    ctx.fillRect(10, 10, 12, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(12, 12, 8, 8);
  } else if (kind === 'moon') {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = '#DCE6F7';
    ctx.fillRect(10, 10, 12, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(12, 12, 8, 8);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(13, 13, 2, 2);
    ctx.fillRect(16, 16, 2, 3);
  } else {
    ctx.fillStyle = '#0D0818';
    ctx.fillRect(0, 0, size, size);
    const r = mulberry32(9911);
    for (let i = 0; i < 180; i++) {
      const px = Math.floor(r() * size);
      const py = Math.floor(r() * size);
      const b = 30 + Math.floor(r() * 55);
      ctx.fillStyle = `rgb(${b},${Math.round(b * 0.72)},${Math.round(b * 1.25)})`;
      ctx.fillRect(px, py, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  if (kind === 'end_sky') {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 3);
  }
  tex.needsUpdate = true;
  mojangWorldTexCache.set(cacheKey, tex);

  if (typeof window !== 'undefined' && typeof Image !== 'undefined' && !mojangWorldTexLoading.has(cacheKey)) {
    mojangWorldTexLoading.add(cacheKey);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        ctx.clearRect(0, 0, size, size);
        if (kind === 'moon') {
          // moon_phases.png is a 4x2 grid of moon phases; top-left tile (0,0) is Full Moon
          const fw = Math.floor(img.naturalWidth / 4) || 32;
          const fh = Math.floor(img.naturalHeight / 2) || 32;
          ctx.drawImage(img, 0, 0, fw, fh, 0, 0, size, size);
        } else {
          ctx.drawImage(img, 0, 0, size, size);
        }
        tex.needsUpdate = true;
        notifySkyWorldTextureLoaded();
      } catch {
        // Keep fallback
      }
    };
    const path =
      kind === 'sun'
        ? 'environment/sun.png'
        : kind === 'moon'
          ? 'environment/moon_phases.png'
          : 'environment/end_sky.png';
    img.src = mojangTextureUrl(path);
  }

  return tex;
}

/**
 * Generates a soft feathered volumetric sun-shaft CanvasTexture (0% alpha along every border!)
 * so sunbeams look like subtle atmospheric sunlight instead of hard-edged white stripes.
 */
function getFeatheredSunRayTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cacheKey = 'env:feathered_sun_ray';
  const cached = mojangWorldTexCache.get(cacheKey);
  if (cached) return cached;

  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(w, h);
  const d = imgData.data;
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1); // 0 = top (near sun), 1 = bottom (fading out)
    const vertFade = Math.sin(Math.min(1, v * 4.5) * (Math.PI / 2)) * Math.pow(1 - v, 1.85);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const horizFade = Math.pow(Math.sin(u * Math.PI), 2.6);
      const alpha = Math.max(0, Math.min(255, Math.round(horizFade * vertFade * 255)));
      const idx = (y * w + x) * 4;
      d[idx] = 255;
      d[idx + 1] = 255;
      d[idx + 2] = 255;
      d[idx + 3] = alpha;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  mojangWorldTexCache.set(cacheKey, tex);
  return tex;
}

/**
 * Helper that batches true 1x1x1 Minecraft voxel coordinates by official block texture
 * so castles, hills, trees, fortresses, and ocean monuments NEVER look like stretched Roblox boxes!
 */
class VoxelHorizonBatcher {
  private buckets = new Map<string, Array<[number, number, number]>>();
  private occupied = new Set<string>();

  add(blockKey: string, x: number, y: number, z: number) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rz = Math.round(z);
    const occKey = `${rx},${ry},${rz}`;
    if (this.occupied.has(occKey)) return;
    this.occupied.add(occKey);
    let list = this.buckets.get(blockKey);
    if (!list) {
      list = [];
      this.buckets.set(blockKey, list);
    }
    list.push([rx, ry, rz]);
  }

  fillBox(
    blockKey: string,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    hollow = false
  ) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          if (
            hollow &&
            x > x0 &&
            x < x1 &&
            y > y0 &&
            y < y1 &&
            z > z0 &&
            z < z1
          ) {
            continue;
          }
          this.add(blockKey, x, y, z);
        }
      }
    }
  }

  buildInto(
    parent: THREE.Group,
    unitBox: THREE.BoxGeometry,
    trackMat: <T extends THREE.Material>(m: T) => T,
    grassTopKey: string = 'grass_top'
  ) {
    const dummy = new THREE.Object3D();
    for (const [blockKey, coords] of this.buckets.entries()) {
      if (coords.length === 0) continue;

      let mat: THREE.Material | THREE.Material[];
      if (blockKey === 'grass_block') {
        const sideTex = getMojangWorldBlockTexture('grass_side');
        const topTex = getMojangWorldBlockTexture(grassTopKey);
        const dirtTex = getMojangWorldBlockTexture('dirt');
        const sideMat = trackMat(new THREE.MeshLambertMaterial({ map: sideTex ?? undefined, color: '#FFFFFF' }));
        const topMat = trackMat(new THREE.MeshLambertMaterial({ map: topTex ?? undefined, color: '#FFFFFF' }));
        const botMat = trackMat(new THREE.MeshLambertMaterial({ map: dirtTex ?? undefined, color: '#FFFFFF' }));
        mat = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
      } else if (blockKey === 'glowstone' || blockKey === 'sea_lantern') {
        const tex = getMojangWorldBlockTexture(blockKey);
        mat = trackMat(
          new THREE.MeshBasicMaterial({
            map: tex ?? undefined,
            color: '#FFFFFF',
          })
        );
      } else {
        const tex = getMojangWorldBlockTexture(blockKey);
        mat = trackMat(
          new THREE.MeshLambertMaterial({
            map: tex ?? undefined,
            color: '#FFFFFF',
          })
        );
      }

      const inst = new THREE.InstancedMesh(unitBox, mat, coords.length);
      for (let i = 0; i < coords.length; i++) {
        const [x, y, z] = coords[i];
        dummy.position.set(x + 0.5, y + 0.5, z + 0.5);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      parent.add(inst);
    }
  }
}

/**
 * Builds a complete, authentic 3D Minecraft Java Edition Sky World using genuine official Mojang
 * environment & block textures (sun.png, moon_phases.png, end_sky.png, stone_bricks.png,
 * grass_block_top.png, netherrack.png, lava_still.png, obsidian.png, prismarine_bricks.png).
 */
export function buildMinecraftSkyWorld(
  preset: BackgroundSkyPreset,
  options: SkyWorldBuildOptions = {}
): BuiltSkyWorld {
  const group = new THREE.Group();
  group.name = `UltraOP_SkyWorld_${preset}`;

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  if (preset === 'transparent' || preset === 'studio_dark' || preset === 'studio_white') {
    return {
      group,
      fog: null,
      dispose: () => {},
    };
  }

  const pal = SKY_WORLD_PALETTES[preset] ?? SKY_WORLD_PALETTES.minecraft_day;
  const showClouds = options.showClouds !== false && pal.hasClouds;
  const showHorizon = options.showWorldHorizon !== false && pal.horizonStyle !== 'none';
  const showSunRays =
    options.showSunRays !== false && Boolean(pal.rayColor && (pal.rayOpacity ?? 0) > 0);

  // 1. Official Minecraft Sky Dome (or authentic Mojang end_sky.png static starfield for The End)
  const skyGeo = trackGeo(new THREE.SphereGeometry(122, 28, 18));
  if (preset === 'end') {
    const endTex = getMojangEnvTexture('end_sky');
    const endMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: endTex ?? undefined,
        color: '#9C82BA',
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    const endDome = new THREE.Mesh(skyGeo, endMat);
    endDome.frustumCulled = false;
    endDome.renderOrder = -100;
    group.add(endDome);
  } else {
    const skyMat = trackMat(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uZenith: { value: new THREE.Color(pal.zenith) },
          uMidSky: { value: new THREE.Color(pal.midSky) },
          uHorizon: { value: new THREE.Color(pal.horizon) },
          uNadir: { value: new THREE.Color(pal.nadir) },
          uGlowDir: { value: new THREE.Vector3(...pal.celestialPos).normalize() },
          uGlowColor: { value: new THREE.Color(pal.celestialGlow) },
          uGlowStrength: {
            value:
              preset === 'minecraft_sunset'
                ? 0.48
                : preset === 'minecraft_ocean'
                  ? 0.34
                  : preset === 'minecraft_storm'
                    ? 0.12
                    : 0.14,
          },
        },
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uZenith;
          uniform vec3 uMidSky;
          uniform vec3 uHorizon;
          uniform vec3 uNadir;
          uniform vec3 uGlowDir;
          uniform vec3 uGlowColor;
          uniform float uGlowStrength;
          varying vec3 vWorldDir;

          void main() {
            vec3 d = normalize(vWorldDir);
            float h = d.y;
            vec3 col;
            if (h >= 0.0) {
              float midT = smoothstep(0.0, 0.28, h);
              float zenT = smoothstep(0.20, 0.82, h);
              col = mix(uHorizon, uMidSky, midT);
              col = mix(col, uZenith, zenT);
            } else {
              float nadT = smoothstep(0.0, -0.38, h);
              col = mix(uHorizon, uNadir, nadT);
            }
            float sunDot = max(0.0, dot(d, uGlowDir));
            float halo = pow(sunDot, 10.0) * uGlowStrength;
            col = mix(col, uGlowColor, clamp(halo, 0.0, 0.58));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.frustumCulled = false;
    skyDome.renderOrder = -100;
    group.add(skyDome);
  }

  // 2. Official Mojang Square Sun (environment/sun.png) or Full Moon (environment/moon_phases.png)
  if (pal.celestial !== 'none') {
    const celGroup = new THREE.Group();
    celGroup.position.set(...pal.celestialPos);
    celGroup.lookAt(0, 0, 0);

    const coreSize = pal.celestial === 'sun' ? 17.5 : 12.0;
    const celTex = getMojangEnvTexture(pal.celestial === 'sun' ? 'sun' : 'moon');
    const coreGeo = trackGeo(new THREE.PlaneGeometry(coreSize, coreSize));
    const coreMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: celTex ?? undefined,
        color: celTex ? '#FFFFFF' : pal.celestialColor,
        transparent: true,
        opacity: preset === 'minecraft_ocean' ? 0.65 : 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    celGroup.add(new THREE.Mesh(coreGeo, coreMat));
    group.add(celGroup);
  }

  // 3. Crisp Minecraft Pixel Starfield (Night & Sunset Twilight)
  if (pal.hasStars && preset !== 'end') {
    const rand = mulberry32(4207);
    const starCount = preset === 'minecraft_sunset' ? 85 : 190;
    const starGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.36, 0.36));
    const starMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#F8FAFC',
        transparent: true,
        opacity: preset === 'minecraft_sunset' ? 0.55 : 0.92,
        fog: false,
      })
    );
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = (preset === 'minecraft_sunset' ? 0.24 : 0.08) + rand() * Math.PI * 0.4;
      const r = 98 + rand() * 10;
      dummy.position.set(
        Math.cos(theta) * Math.cos(phi) * r,
        Math.sin(phi) * r + 6,
        Math.sin(theta) * Math.cos(phi) * r
      );
      dummy.scale.setScalar(0.55 + rand() * 0.85);
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
    }
    stars.instanceMatrix.needsUpdate = true;
    stars.computeBoundingSphere();
    group.add(stars);
  }

  // 4. Authentic Official Minecraft Fancy Flat Cloud Layer (Pure Crisp White on Day!)
  // Snapped to a single uniform-altitude voxel grid so zero clouds clip or overlap!
  if (showClouds) {
    const rand = mulberry32(preset === 'minecraft_storm' ? 911 : 1337);
    const cloudGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const topCol = new THREE.Color(pal.cloudColor);
    const sideCol = new THREE.Color(pal.cloudSideTint);
    const botCol = new THREE.Color(pal.cloudBottomTint);

    const cloudMats = [
      trackMat(new THREE.MeshBasicMaterial({ color: sideCol, transparent: true, opacity: pal.cloudOpacity, fog: true })),
      trackMat(new THREE.MeshBasicMaterial({ color: sideCol, transparent: true, opacity: pal.cloudOpacity, fog: true })),
      trackMat(new THREE.MeshBasicMaterial({ color: topCol, transparent: true, opacity: pal.cloudOpacity, fog: true })),
      trackMat(new THREE.MeshBasicMaterial({ color: botCol, transparent: true, opacity: pal.cloudOpacity, fog: true })),
      trackMat(new THREE.MeshBasicMaterial({ color: sideCol, transparent: true, opacity: pal.cloudOpacity, fog: true })),
      trackMat(new THREE.MeshBasicMaterial({ color: sideCol, transparent: true, opacity: pal.cloudOpacity, fog: true })),
    ];

    const cloudSpecs: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
    const cloudThickness = 1.4;
    const deckY = preset === 'minecraft_storm' ? 16.0 : 19.5;
    const usedCells = new Set<string>();

    for (let gz = -80; gz <= 48; gz += 12) {
      for (let gx = -84; gx <= 84; gx += 16) {
        if (Math.hypot(gx, gz) < 16) continue;
        if (rand() > (preset === 'minecraft_storm' ? 0.56 : 0.42)) continue;
        const cellKey = `${gx}_${gz}`;
        if (usedCells.has(cellKey)) continue;
        usedCells.add(cellKey);

        const w = (2 + Math.floor(rand() * 2)) * 4;
        const d = (1 + Math.floor(rand() * 2)) * 4;
        cloudSpecs.push({ x: gx, y: deckY, z: gz, sx: w, sy: cloudThickness, sz: d });
        if (rand() > 0.45) {
          cloudSpecs.push({
            x: gx + 4,
            y: deckY,
            z: gz + d / 2 + 2,
            sx: Math.max(4, w - 4),
            sy: cloudThickness,
            sz: 4,
          });
        }
      }
    }

    const cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMats, cloudSpecs.length);
    const dummy = new THREE.Object3D();
    cloudSpecs.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      cloudMesh.setMatrixAt(idx, dummy.matrix);
    });
    cloudMesh.instanceMatrix.needsUpdate = true;
    cloudMesh.computeBoundingSphere();
    group.add(cloudMesh);
  }

  // 5. Soft Feathered Atmospheric Sunbeams (zero hard-edged plastic rectangles!)
  if (showSunRays && pal.rayColor && (pal.rayOpacity ?? 0) > 0) {
    const rayTex = getFeatheredSunRayTexture();
    const rayGeo = trackGeo(new THREE.PlaneGeometry(14, 58));
    const rayMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: rayTex ?? undefined,
        color: pal.rayColor,
        transparent: true,
        opacity: pal.rayOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    );
    const sunX = pal.celestialPos[0];
    const tilt = preset === 'minecraft_ocean' ? 0.14 : sunX < 0 ? -0.36 : 0.34;
    const rayConfigs: Array<[number, number, number, number]> = [
      [sunX * 0.52 - 12, 20, -44, 1.15],
      [sunX * 0.42, 23, -48, 1.45],
      [sunX * 0.32 + 12, 20, -42, 1.1],
    ];
    for (const [rx, ry, rz, sx] of rayConfigs) {
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.position.set(rx, ry, rz);
      ray.rotation.set(0.06, 0, tilt);
      ray.scale.set(sx, 1, 1);
      group.add(ray);
    }
  }

  // 6. Genuine 1x1x1 Official-Mojang-Textured Minecraft Voxel World Horizon!
  if (showHorizon) {
    const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const batch = new VoxelHorizonBatcher();

    if (
      pal.horizonStyle === 'overworld' ||
      pal.horizonStyle === 'forest' ||
      pal.horizonStyle === 'sunset_peaks' ||
      pal.horizonStyle === 'night_pines'
    ) {
      const rand = mulberry32(pal.horizonStyle === 'forest' ? 777 : 2025);
      const isNight = pal.horizonStyle === 'night_pines';
      const isSunset = pal.horizonStyle === 'sunset_peaks';
      const isForest = pal.horizonStyle === 'forest';
      const grassTopKey = isNight
        ? 'grass_top_night'
        : isSunset
          ? 'grass_top_sunset'
          : isForest
            ? 'grass_top_forest'
            : 'grass_top';

      // Tiled 1:1 Mojang Grass Meadow Floor extending to horizon fog
      const groundGeo = trackGeo(new THREE.PlaneGeometry(168, 168));
      groundGeo.rotateX(-Math.PI / 2);
      const groundTex = getMojangWorldBlockTexture(grassTopKey, 84, 84);
      const groundMat = trackMat(
        new THREE.MeshLambertMaterial({
          map: groundTex ?? undefined,
          color: '#FFFFFF',
        })
      );
      const farGround = new THREE.Mesh(groundGeo, groundMat);
      farGround.position.y = -2.02;
      group.add(farGround);

      // Authentic 1x1x1 stepped Minecraft terrain hills & stone outcrops in distant chunks
      const hillClusters = isSunset ? 16 : 14;
      for (let i = 0; i < hillClusters; i++) {
        const ang = (i / hillClusters) * Math.PI * 2 + (rand() - 0.5) * 0.2;
        const dist = 30 + rand() * 18;
        const cx = Math.round(Math.cos(ang) * dist);
        const cz = Math.round(Math.sin(ang) * dist);
        const radX = 4 + Math.floor(rand() * 4);
        const radZ = 4 + Math.floor(rand() * 4);
        const maxH = (isSunset ? 5 : 3) + Math.floor(rand() * (isSunset ? 5 : 3));

        for (let dx = -radX; dx <= radX; dx++) {
          for (let dz = -radZ; dz <= radZ; dz++) {
            const norm = Math.hypot(dx / (radX + 0.5), dz / (radZ + 0.5));
            if (norm > 1.0) continue;
            const h = Math.max(1, Math.round(maxH * (1 - norm * norm)));
            const topY = -2 + h;
            const isCliffFace =
              Math.abs(dx) >= radX - 1 || Math.abs(dz) >= radZ - 1 || h >= 5;
            batch.add(h >= 6 && rand() > 0.45 ? 'stone' : 'grass_block', cx + dx, topY, cz + dz);
            if (isCliffFace) {
              for (let y = -2; y < topY; y++) {
                batch.add(y < topY - 1 ? 'stone' : 'dirt', cx + dx, y, cz + dz);
              }
            }
          }
        }
      }

      // Authentic 1x1x1 Minecraft Oak & Spruce Trees (classic 5x5 + 3x3 blocky canopy!)
      const leafKey = isNight || isSunset ? 'spruce_leaves' : 'oak_leaves';
      const treeCount = isForest ? 22 : isNight ? 16 : 14;
      for (let t = 0; t < treeCount; t++) {
        const ang = (t / treeCount) * Math.PI * 2 + (rand() - 0.5) * 0.18;
        const dist = (isForest ? 20 : 24) + rand() * 18;
        const tx = Math.round(Math.cos(ang) * dist);
        const tz = Math.round(Math.sin(ang) * dist);
        const trunkH = (isForest ? 4 : 3) + Math.floor(rand() * 2);

        for (let y = -2; y < -2 + trunkH; y++) {
          batch.add('oak_log', tx, y, tz);
        }
        const canopyBase = -2 + trunkH;
        // Classic Minecraft 5x5x2 lower leaf skirt (skipping 4 corners on upper row)
        for (let ly = 0; ly < 2; ly++) {
          for (let dx = -2; dx <= 2; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
              if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && (ly === 1 || rand() > 0.4)) continue;
              batch.add(leafKey, tx + dx, canopyBase + ly, tz + dz);
            }
          }
        }
        // Classic Minecraft 3x3 + cross crown
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            batch.add(leafKey, tx + dx, canopyBase + 2, tz + dz);
          }
        }
        batch.add(leafKey, tx, canopyBase + 3, tz);
        batch.add(leafKey, tx + 1, canopyBase + 3, tz);
        batch.add(leafKey, tx - 1, canopyBase + 3, tz);
        batch.add(leafKey, tx, canopyBase + 3, tz + 1);
        batch.add(leafKey, tx, canopyBase + 3, tz - 1);
      }

      batch.buildInto(group, unitBox, trackMat, grassTopKey);
    } else if (pal.horizonStyle === 'castle_siege') {
      // Authentic Minecraft Stone-Brick & Deepslate-Tile Medieval Castle (100% 1x1x1 Mojang voxels — ZERO Roblox boxes!)
      const farFloorGeo = trackGeo(new THREE.PlaneGeometry(160, 160));
      farFloorGeo.rotateX(-Math.PI / 2);
      const floorTex = getMojangWorldBlockTexture('cobblestone', 80, 80);
      const farFloorMat = trackMat(
        new THREE.MeshLambertMaterial({
          map: floorTex ?? undefined,
          color: '#7E868C',
        })
      );
      const farFloor = new THREE.Mesh(farFloorGeo, farFloorMat);
      farFloor.position.y = -2.02;
      group.add(farFloor);

      const rand = mulberry32(4411);
      const wallBlock = (y: number) =>
        y <= 0 && rand() > 0.55
          ? 'mossy_stone_bricks'
          : rand() > 0.84
            ? 'cracked_stone_bricks'
            : 'stone_bricks';

      const cz = -30;
      // 1. Curtain wall (x = -26..26, height -2..4) with genuine 1-block battlements & recessed gatehouse
      for (let x = -26; x <= 26; x++) {
        const isGateOpening = Math.abs(x) <= 2;
        for (let y = -2; y <= 4; y++) {
          if (isGateOpening && y <= 2) continue;
          if (Math.abs(x) === 2 && y === 2) {
            batch.add('stone_bricks', x, y, cz);
            continue;
          }
          batch.add(wallBlock(y), x, y, cz);
          batch.add(wallBlock(y), x, y, cz - 1);
        }
        // 1-block alternating battlements (merlons) along top of wall
        if (Math.abs(x) % 2 === 0) {
          batch.add('stone_bricks', x, 5, cz);
        }
        // Decorative buttress ribs every 6 blocks
        if (Math.abs(x) % 6 === 0 && Math.abs(x) > 4) {
          for (let y = -2; y <= 3; y++) {
            batch.add(y === 3 ? 'deepslate_tiles' : 'cobblestone', x, y, cz + 1);
          }
        }
      }
      // Warm gatehouse glowstone lanterns flanking the castle archway
      batch.add('glowstone', -3, 2, cz + 1);
      batch.add('glowstone', 3, 2, cz + 1);
      for (let x = -3; x <= 3; x++) {
        batch.add('deepslate_tiles', x, 5, cz + 1);
      }

      // 2. Twin Royal Keep Towers (x = -11 and +11) with gold-trimmed parapets & stepped deepslate spires!
      for (const tx of [-11, 11]) {
        for (let y = -2; y <= 9; y++) {
          for (let dx = -2; dx <= 2; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
              const isEdge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
              if (!isEdge) continue;
              // Narrow glowing castle windows at y=4,5
              if (dz === 2 && dx === 0 && (y === 4 || y === 5)) {
                batch.add('glowstone', tx + dx, y, cz - 1 + dz);
                continue;
              }
              batch.add(y === 8 ? 'gold_block' : wallBlock(y), tx + dx, y, cz - 1 + dz);
            }
          }
        }
        // Overhanging corbelled parapet at y=10
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            if (Math.abs(dx) === 3 || Math.abs(dz) === 3) {
              if ((Math.abs(dx) + Math.abs(dz)) % 2 === 0) {
                batch.add('stone_bricks', tx + dx, 10, cz - 1 + dz);
              }
            }
          }
        }
        // Authentic stepped Minecraft Deepslate Tile pyramid spire roof (y=10..15)
        for (let step = 0; step <= 3; step++) {
          const r = 3 - step;
          for (let dx = -r; dx <= r; dx++) {
            for (let dz = -r; dz <= r; dz++) {
              if (Math.abs(dx) === r || Math.abs(dz) === r || step === 3) {
                batch.add('deepslate_tiles', tx + dx, 10 + step, cz - 1 + dz);
              }
            }
          }
        }
        batch.add('gold_block', tx, 14, cz - 1);
        batch.add('gold_block', tx, 15, cz - 1);
      }

      // 3. Outer Corner Bastion Towers (x = -25 and +25)
      for (const ox of [-25, 25]) {
        for (let y = -2; y <= 7; y++) {
          for (let dx = -2; dx <= 2; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
              if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
              if (dz === 2 && dx === 0 && y === 4) {
                batch.add('glowstone', ox + dx, y, cz + dz);
                continue;
              }
              batch.add(y === 6 ? 'spruce_planks' : wallBlock(y), ox + dx, y, cz + dz);
            }
          }
        }
        for (let step = 0; step <= 2; step++) {
          const r = 2 - step;
          for (let dx = -r; dx <= r; dx++) {
            for (let dz = -r; dz <= r; dz++) {
              batch.add('deepslate_tiles', ox + dx, 8 + step, cz + dz);
            }
          }
        }
      }

      batch.buildInto(group, unitBox, trackMat);
    } else if (pal.horizonStyle === 'ocean_atlantis') {
      // Official Mojang Sand Seabed + 1x1x1 Prismarine Ocean Monument + Voxel Kelp!
      const seabedGeo = trackGeo(new THREE.PlaneGeometry(150, 150));
      seabedGeo.rotateX(-Math.PI / 2);
      const sandTex = getMojangWorldBlockTexture('sand', 75, 75);
      const seabedMat = trackMat(
        new THREE.MeshLambertMaterial({
          map: sandTex ?? undefined,
          color: '#7EB3B8',
        })
      );
      const seabed = new THREE.Mesh(seabedGeo, seabedMat);
      seabed.position.y = -2.02;
      group.add(seabed);

      // Authentic stepped Minecraft Ocean Monument built from prismarine_bricks, dark_prismarine & sea_lantern
      const mz = -32;
      for (let tier = 0; tier < 6; tier++) {
        const halfW = 11 - tier * 2;
        const halfD = 8 - tier;
        const y = -2 + tier;
        for (let dx = -halfW; dx <= halfW; dx++) {
          for (let dz = -halfD; dz <= halfD; dz++) {
            if (Math.abs(dx) !== halfW && Math.abs(dz) !== halfD && tier < 5) continue;
            const isLantern =
              dz === halfD && (Math.abs(dx) === 3 || Math.abs(dx) === 7) && tier === 2;
            const bKey = isLantern
              ? 'sea_lantern'
              : tier === 5 || Math.abs(dx) === halfW
                ? 'dark_prismarine'
                : 'prismarine_bricks';
            batch.add(bKey, dx, y, mz + dz);
          }
        }
      }
      // Glowing Sea Lantern entrance pillars & twin flanking wings
      for (const sx of [-15, 15]) {
        batch.fillBox('prismarine_bricks', sx - 3, -2, mz + 1, sx + 3, 2, mz + 5, true);
        batch.add('sea_lantern', sx, 3, mz + 3);
        batch.add('dark_prismarine', sx - 3, 3, mz + 5);
        batch.add('dark_prismarine', sx + 3, 3, mz + 5);
      }

      // Authentic blocky Kelp stalks
      const rand = mulberry32(888);
      for (let k = 0; k < 22; k++) {
        const ang = (k / 22) * Math.PI * 2;
        const dist = 14 + rand() * 18;
        const kx = Math.round(Math.cos(ang) * dist);
        const kz = Math.round(Math.sin(ang) * dist);
        const kh = 3 + Math.floor(rand() * 5);
        for (let y = -2; y < -2 + kh; y++) {
          batch.add('kelp', kx, y, kz);
        }
      }
      batch.buildInto(group, unitBox, trackMat);

      const bubbleGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.18, 0.18));
      const bubbleMat = trackMat(
        new THREE.MeshBasicMaterial({ color: '#CCFBF1', transparent: true, opacity: 0.65 })
      );
      const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, 60);
      const dummy = new THREE.Object3D();
      for (let b = 0; b < 60; b++) {
        dummy.position.set((rand() - 0.5) * 30, -1 + rand() * 16, -24 + rand() * 28);
        dummy.scale.setScalar(0.6 + rand() * 1.2);
        dummy.updateMatrix();
        bubbles.setMatrixAt(b, dummy.matrix);
      }
      bubbles.instanceMatrix.needsUpdate = true;
      bubbles.computeBoundingSphere();
      group.add(bubbles);
    } else if (pal.horizonStyle === 'nether_cliffs') {
      // Official Mojang Tiled Lava Sea + 1x1x1 Netherrack Cliffs + Nether Brick Fortress + Glowstone Clusters!
      const lavaGeo = trackGeo(new THREE.PlaneGeometry(160, 160));
      lavaGeo.rotateX(-Math.PI / 2);
      const lavaTex = getMojangWorldBlockTexture('lava_still', 80, 80);
      const lavaMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: lavaTex ?? undefined,
          color: '#FFFFFF',
        })
      );
      const lavaSea = new THREE.Mesh(lavaGeo, lavaMat);
      lavaSea.position.y = -3.8;
      group.add(lavaSea);

      const rand = mulberry32(666);
      // 1. Official Nether Bricks Fortress Viaduct & Lookout Tower across the back lava lake!
      const fz = -28;
      for (let x = -22; x <= 22; x++) {
        batch.add('nether_bricks', x, 1, fz);
        batch.add('nether_bricks', x, 1, fz - 1);
        batch.add('nether_bricks', x, 1, fz - 2);
        if (Math.abs(x) % 2 === 0) {
          batch.add('nether_bricks', x, 2, fz);
          batch.add('nether_bricks', x, 2, fz - 2);
        }
        // Deep Fortress support pillars plunging down into the lava sea
        if (Math.abs(x) % 8 === 0) {
          for (let y = -4; y <= 0; y++) {
            batch.add('nether_bricks', x, y, fz);
            batch.add('nether_bricks', x + 1, y, fz);
            batch.add('nether_bricks', x, y, fz - 2);
            batch.add('nether_bricks', x + 1, y, fz - 2);
          }
        }
      }
      // Fortress central Blaze-spawner bastion tower
      batch.fillBox('nether_bricks', -3, -4, fz - 4, 3, 6, fz + 1, true);
      for (let x = -3; x <= 3; x += 2) {
        batch.add('nether_bricks', x, 7, fz + 1);
        batch.add('nether_bricks', x, 7, fz - 4);
      }
      batch.add('glowstone', 0, 5, fz + 1);

      // 2. Stepped 1x1x1 Netherrack & Basalt Volcanic Pillars + Hanging Glowstone
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + 0.15;
        const dist = 28 + rand() * 18;
        const cx = Math.round(Math.cos(ang) * dist);
        const cz = Math.round(Math.sin(ang) * dist);
        const h = 7 + Math.floor(rand() * 9);
        const isBasalt = i % 3 === 0;
        const matKey = isBasalt ? 'basalt_side' : 'netherrack';
        for (let y = -4; y < -4 + h; y++) {
          const r = y > -4 + h - 3 ? 1 : 2;
          for (let dx = -r; dx <= r; dx++) {
            for (let dz = -r; dz <= r; dz++) {
              if (Math.abs(dx) === r && Math.abs(dz) === r && rand() > 0.45) continue;
              if (Math.abs(dx) < r && Math.abs(dz) < r && y < -4 + h - 1) continue;
              batch.add(matKey, cx + dx, y, cz + dz);
            }
          }
        }
        // Natural hanging Glowstone cluster on select cliffs
        if (i % 4 === 1) {
          batch.add('glowstone', cx, -4 + h, cz);
          batch.add('glowstone', cx + 1, -4 + h - 1, cz);
          batch.add('glowstone', cx, -4 + h - 1, cz + 1);
        }
      }
      batch.buildInto(group, unitBox, trackMat);

      // Floating Nether embers
      const emberGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.15, 0.15));
      const emberMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FDBA74' }));
      const embers = new THREE.InstancedMesh(emberGeo, emberMat, 55);
      const dummy = new THREE.Object3D();
      for (let e = 0; e < 55; e++) {
        dummy.position.set((rand() - 0.5) * 32, -1 + rand() * 14, -24 + rand() * 28);
        dummy.scale.setScalar(0.6 + rand() * 1.1);
        dummy.updateMatrix();
        embers.setMatrixAt(e, dummy.matrix);
      }
      embers.instanceMatrix.needsUpdate = true;
      embers.computeBoundingSphere();
      group.add(embers);
    } else if (pal.horizonStyle === 'end_spires') {
      // Official Mojang End Stone Island Ring + 1x1x1 Obsidian Pillars + Bedrock Caps + End Crystals!
      const crystalPositions: Array<[number, number, number]> = [];
      const pillarCount = 8;
      for (let i = 0; i < pillarCount; i++) {
        const ang = (i / pillarCount) * Math.PI * 2 + 0.35;
        const dist = 24 + (i % 3) * 5;
        const px = Math.round(Math.cos(ang) * dist);
        const pz = Math.round(Math.sin(ang) * dist);
        const ph = 10 + (i % 4) * 3;

        // End stone island base around each obsidian pillar
        for (let dx = -3; dx <= 3; dx++) {
          for (let dz = -3; dz <= 3; dz++) {
            if (Math.hypot(dx, dz) > 3.2) continue;
            batch.add('end_stone', px + dx, -3, pz + dz);
            if (Math.hypot(dx, dz) <= 2.2) {
              batch.add('end_stone', px + dx, -4, pz + dz);
            }
          }
        }
        // Authentic 3x3 hollow Obsidian Pillar
        for (let y = -2; y < -2 + ph; y++) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              if (dx === 0 && dz === 0 && y < -3 + ph) continue;
              batch.add('obsidian', px + dx, y, pz + dz);
            }
          }
        }
        batch.add('bedrock', px, -2 + ph, pz);
        crystalPositions.push([px + 0.5, -2 + ph + 2.0, pz + 0.5]);
      }
      batch.buildInto(group, unitBox, trackMat);

      const crystalGeo = trackGeo(new THREE.BoxGeometry(1.15, 1.15, 1.15));
      const crystalMat = trackMat(
        new THREE.MeshBasicMaterial({ color: '#F0ABFC', transparent: true, opacity: 0.92 })
      );
      const crystals = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalPositions.length);
      const dummy = new THREE.Object3D();
      crystalPositions.forEach(([cx, cy, cz], idx) => {
        dummy.position.set(cx, cy, cz);
        dummy.rotation.set(0.6, 0.8 + idx * 0.4, 0.4);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        crystals.setMatrixAt(idx, dummy.matrix);
      });
      crystals.instanceMatrix.needsUpdate = true;
      crystals.computeBoundingSphere();
      group.add(crystals);
    }
  }

  disableRaycastRecursively(group);

  const fog = new THREE.Fog(pal.fogColor, pal.fogNear, pal.fogFar);

  return {
    group,
    fog,
    dispose: () => {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// REAL UV-Mapped Minecraft Player Background Army Crowd (Up to 100 Players!)
// Real 64x64 Minecraft Skins + Real Mojang Armor Layers + Real 3D Weapons!
// ---------------------------------------------------------------------------

export interface ArmyCrowdSkinInput {
  id: string;
  name: string;
  dataUrl: string;
  variant: PlayerVariant;
}

export interface ArmyCrowdBuildOptions {
  formation?: ArmyFormationStyle;
  armorStyle?: ArmyArmorStyle;
  weaponStyle?: ArmyWeaponStyle;
  skinStyle?: ArmySkinStyle;
  seed?: number;
  skins?: ArmyCrowdSkinInput[];
  officialLookup?: OfficialTextureLookup | null;
}

export interface BuiltArmyCrowd {
  group: THREE.Group;
  soldierCount: number;
  formation: ArmyFormationStyle;
  armorStyle: ArmyArmorStyle;
  weaponStyle: ArmyWeaponStyle;
  skinStyle: ArmySkinStyle;
  hasEnchanted: boolean;
  dispose: () => void;
}

export type ArmySoldierStance =
  | 'idle_relaxed'
  | 'guard_ready'
  | 'weapon_raised'
  | 'mining_swing'
  | 'walking_wander'
  | 'sneak_crouch';

export interface ArmySoldierPlacement {
  x: number;
  z: number;
  yaw: number;
  stance: ArmySoldierStance;
}

export type ArmyArmorTier = Exclude<ArmorMaterial, 'none' | 'custom' | 'turtle'>;
export type ArmyWealthTier = 'poor' | 'middle' | 'rich' | 'enchanted_god';

export interface ResolvedSoldierGear {
  wealthTier: ArmyWealthTier;
  helmetTier: ArmyArmorTier | null;
  chestTier: ArmyArmorTier | null;
  leggingsTier: ArmyArmorTier | null;
  bootsTier: ArmyArmorTier | null;
  enchantedArmor: boolean;
  rightAssetId: string | null;
  rightEnchanted: boolean;
  leftShield: boolean;
  leftAssetId: string | null;
}

/**
 * Pure placement generator for Background Army Crowd:
 * - 'rows': disciplined battle ranks behind the hero stage
 * - 'surround_random': organic 360° full-world circle surround (non-structured, Poisson spaced)
 * - 'scatter_world': loose natural clusters + wandering solo players across the whole world
 */
export function computeArmyCrowdPlacement(
  count: number,
  formation: ArmyFormationStyle = 'rows',
  seed = 1
): ArmySoldierPlacement[] {
  const safeCount = Math.max(0, Math.min(100, Math.round(count)));
  if (safeCount <= 0) return [];

  const rand = mulberry32(100100 + safeCount * 31 + Math.round(seed) * 7919);
  const placements: ArmySoldierPlacement[] = [];

  if (formation === 'rows') {
    const colsPerRow = safeCount <= 25 ? 9 : safeCount <= 50 ? 12 : 15;
    for (let i = 0; i < safeCount; i++) {
      const row = Math.floor(i / colsPerRow);
      const col = i % colsPerRow;
      const rowItems = Math.min(colsPerRow, safeCount - row * colsPerRow);
      const colCentered = col - (rowItems - 1) / 2;
      const jitterX = (rand() - 0.5) * 0.28;
      const jitterZ = (rand() - 0.5) * 0.26;
      const x = colCentered * 1.24 + jitterX;
      const z = -3.65 - row * 1.32 + Math.abs(colCentered) * 0.08 + jitterZ;
      const yaw = Math.atan2(-x, 3.6 - z) * 0.42 + (rand() - 0.5) * 0.16;
      placements.push({
        x,
        z,
        yaw,
        stance: i % 3 === 0 ? 'weapon_raised' : 'guard_ready',
      });
    }
    return placements;
  }

  const STANCES: ArmySoldierStance[] = [
    'idle_relaxed',
    'guard_ready',
    'weapon_raised',
    'mining_swing',
    'walking_wander',
    'sneak_crouch',
  ];

  const isFarEnough = (cx: number, cz: number, minDist: number): boolean => {
    // Keep hero center stage unobstructed (radius >= 3.2 blocks)
    if (Math.hypot(cx, cz) < 3.2) return false;
    // Prevent foreground players from photobombing right inside the default Hero camera lens (~x:2.3, z:4.4)
    if (cz > 1.2 && Math.hypot(cx - 2.3, cz - 4.4) < 3.1) return false;
    for (let j = 0; j < placements.length; j++) {
      const p = placements[j];
      if (Math.hypot(cx - p.x, cz - p.z) < minDist) return false;
    }
    return true;
  };

  if (formation === 'surround_random') {
    // Organic 360° circle around the entire world — denser in visible mid-ring (3.2..8.5) and tapering to 13.0
    const maxR = safeCount <= 25 ? 8.8 : safeCount <= 50 ? 11.2 : 13.4;
    for (let i = 0; i < safeCount; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 48; attempt++) {
        const angle = rand() * Math.PI * 2;
        // Power bias keeps a lively crowd close enough to fill the frame while still sprawling wide
        const rNorm = Math.pow(rand(), 0.72);
        const radius = 3.15 + rNorm * (maxR - 3.15);
        const cx = Math.cos(angle) * radius;
        const cz = Math.sin(angle) * radius;
        const minSpacing = attempt < 28 ? 1.32 : 1.02;
        if (isFarEnough(cx, cz, minSpacing)) {
          // 70% look loosely toward center stage with organic variation; 30% face neighbors/patrol
          const towardCenter = Math.atan2(-cx, -cz);
          const yaw =
            rand() < 0.7
              ? towardCenter + (rand() - 0.5) * 0.92
              : rand() * Math.PI * 2 - Math.PI;
          const stance = STANCES[Math.floor(rand() * STANCES.length)];
          placements.push({ x: cx, z: cz, yaw, stance });
          placed = true;
          break;
        }
      }
      if (!placed) {
        const fallbackAngle = (i / safeCount) * Math.PI * 2 + rand() * 0.35;
        const fallbackR = 4.2 + (i % 5) * 1.55 + rand() * 0.7;
        const cx = Math.cos(fallbackAngle) * fallbackR;
        const cz = Math.sin(fallbackAngle) * fallbackR;
        placements.push({
          x: cx,
          z: cz,
          yaw: Math.atan2(-cx, -cz) + (rand() - 0.5) * 0.8,
          stance: STANCES[i % STANCES.length],
        });
      }
    }
    return placements;
  }

  // 'scatter_world': Natural SMP world clusters (2-5 players chatting/mining) + solo roamers all around
  const clusterCount = Math.max(4, Math.min(9, Math.round(safeCount / 7)));
  const clusters: Array<{ cx: number; cz: number }> = [];
  for (let c = 0; c < clusterCount; c++) {
    const a = (c / clusterCount) * Math.PI * 2 + (rand() - 0.5) * 0.65;
    const r = 4.5 + rand() * 6.8;
    clusters.push({ cx: Math.cos(a) * r, cz: Math.sin(a) * r });
  }

  for (let i = 0; i < safeCount; i++) {
    let placed = false;
    const useCluster = rand() < 0.68;
    const hub = clusters[Math.floor(rand() * clusters.length)];
    for (let attempt = 0; attempt < 48; attempt++) {
      let cx: number;
      let cz: number;
      if (useCluster) {
        const ca = rand() * Math.PI * 2;
        const cr = 0.7 + rand() * 2.8;
        cx = hub.cx + Math.cos(ca) * cr;
        cz = hub.cz + Math.sin(ca) * cr;
      } else {
        const a = rand() * Math.PI * 2;
        const r = 3.3 + rand() * 10.2;
        cx = Math.cos(a) * r;
        cz = Math.sin(a) * r;
      }
      if (isFarEnough(cx, cz, attempt < 28 ? 1.28 : 1.0)) {
        const yaw = useCluster
          ? Math.atan2(hub.cx - cx, hub.cz - cz) + (rand() - 0.5) * 1.15
          : rand() * Math.PI * 2 - Math.PI;
        const stance = STANCES[Math.floor(rand() * STANCES.length)];
        placements.push({ x: cx, z: cz, yaw, stance });
        placed = true;
        break;
      }
    }
    if (!placed) {
      const a = rand() * Math.PI * 2;
      const r = 5.2 + rand() * 7.5;
      placements.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        yaw: rand() * Math.PI * 2 - Math.PI,
        stance: STANCES[i % STANCES.length],
      });
    }
  }
  return placements;
}

function createUVMappedBoxGeometry(
  wPx: number,
  hPx: number,
  dPx: number,
  uvSpec: BoxUVSpec,
  texW: number,
  texH: number,
  inflatePx = 0,
  pivotOffsetY = 0
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(
    (wPx + inflatePx * 2) * MC_PIXEL,
    (hPx + inflatePx * 2) * MC_PIXEL,
    (dPx + inflatePx * 2) * MC_PIXEL
  );
  const uvs = computeMinecraftBoxUVArray(uvSpec, texW, texH);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (pivotOffsetY !== 0) {
    geo.translate(0, pivotOffsetY, 0);
  }
  return geo;
}

function getCachedArmySkinTexture(skin: ArmyCrowdSkinInput): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = armySkinTexCache.get(skin.id);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  // Immediate Steve-like fallback so frame 1 is never blank while image decodes
  ctx.fillStyle = '#B88968';
  ctx.fillRect(0, 0, 32, 16);
  ctx.fillStyle = '#3B2A1E';
  ctx.fillRect(8, 8, 8, 2);
  ctx.fillStyle = '#2B6CB0';
  ctx.fillRect(16, 16, 24, 16);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 16, 16, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  armySkinTexCache.set(skin.id, tex);

  if (
    skin.dataUrl &&
    typeof window !== 'undefined' &&
    typeof Image !== 'undefined' &&
    !armySkinTexLoading.has(skin.id)
  ) {
    armySkinTexLoading.add(skin.id);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        ctx.clearRect(0, 0, 64, 64);
        ctx.drawImage(img, 0, 0, 64, img.naturalHeight <= 32 ? 32 : 64);
        tex.needsUpdate = true;
        notifySkyWorldTextureLoaded();
      } catch {
        // Keep fallback
      }
    };
    img.src = skin.dataUrl;
  }

  return tex;
}

const armyArmorTexCache = new Map<string, THREE.CanvasTexture>();
const armyArmorTexLoading = new Set<string>();

function tintCanvasRectRgb(ctx: CanvasRenderingContext2D, w: number, h: number, hex: string) {
  const [tr, tg, tb] = hexToRgbTuple(hex);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    d[i] = Math.round((d[i] * tr) / 255);
    d[i + 1] = Math.round((d[i + 1] * tg) / 255);
    d[i + 2] = Math.round((d[i + 2] * tb) / 255);
  }
  ctx.putImageData(imgData, 0, 0);
}

function getCachedArmyArmorTexture(
  material: ArmyArmorTier,
  layer: 1 | 2
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cacheKey = `${material}:${layer}`;
  const existing = armyArmorTexCache.get(cacheKey);
  if (existing) return existing;

  // Start immediately with our crisp procedural Mojang-layout fallback canvas (64x32)
  const fallbackTex = getOfficialArmorLayerTexture(material, layer);
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return fallbackTex;
  ctx.imageSmoothingEnabled = false;
  if (fallbackTex?.image) {
    ctx.drawImage(fallbackTex.image as CanvasImageSource, 0, 0, 64, 32);
  }
  fallbackTex?.dispose();

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  armyArmorTexCache.set(cacheKey, tex);

  const url =
    layer === 1
      ? OFFICIAL_MOJANG_ARMOR_URLS[material]?.layer1
      : OFFICIAL_MOJANG_ARMOR_URLS[material]?.layer2;

  const paintImg = (img: HTMLImageElement) => {
    ctx.clearRect(0, 0, 64, 32);
    ctx.drawImage(img, 0, 0, 64, 32);
    // Mojang's leather.png is grayscale white — apply vanilla Mojang leather brown #A06540!
    if (material === 'leather') {
      tintCanvasRectRgb(ctx, 64, 32, '#A06540');
    }
    tex.needsUpdate = true;
  };

  if (
    url &&
    typeof window !== 'undefined' &&
    typeof Image !== 'undefined' &&
    !armyArmorTexLoading.has(cacheKey)
  ) {
    armyArmorTexLoading.add(cacheKey);
    const cachedImg = mojangArmorImgCache.get(url);
    if (cachedImg && cachedImg.naturalWidth > 0) {
      paintImg(cachedImg);
    } else {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          mojangArmorImgCache.set(url, img);
          paintImg(img);
          notifySkyWorldTextureLoaded();
        } catch {
          // Keep procedural fallback
        }
      };
      img.src = url;
    }
  }

  return tex;
}

const ARMY_ARMOR_TIERS: ArmyArmorTier[] = [
  'leather',
  'chainmail',
  'iron',
  'golden',
  'diamond',
  'netherite',
];

const ARMY_ENCHANT_SETTINGS: EnchantmentSettings = {
  enabled: true,
  vanillaStyle: true,
  customColor: '#A64DFF',
  intensity: 0.92,
  speed: 1.0,
};

/**
 * Pure gear & wealth tier resolver supporting:
 * - Rich vs Poor (SMP): Poor unarmored/partial-leather noobs -> Iron/Chainmail mid-tier -> Rich Diamond/Gold -> Full Enchanted Netherite/Diamond Gods!
 * - SMP Variety Weapons: Shield-only, Swords, Axes, Pickaxes, Shovels, Torches, Bows, Maces, Bread, Golden Apples & Unarmed!
 */
export function resolveSoldierSocialGear(
  armorStyle: ArmyArmorStyle,
  weaponStyle: ArmyWeaponStyle,
  index: number,
  rand: () => number
): ResolvedSoldierGear {
  let wealthTier: ArmyWealthTier = 'middle';
  let helmetTier: ArmyArmorTier | null = null;
  let chestTier: ArmyArmorTier | null = null;
  let leggingsTier: ArmyArmorTier | null = null;
  let bootsTier: ArmyArmorTier | null = null;
  let enchantedArmor = false;

  const setFull = (tier: ArmyArmorTier) => {
    helmetTier = tier;
    chestTier = tier;
    leggingsTier = tier;
    bootsTier = tier;
  };

  if (armorStyle === 'rich_vs_poor') {
    const roll = rand();
    if (roll < 0.32) {
      // POOR / STARTER NOOB: either zero armor (raw skin!) or mismatched partial leather pieces
      wealthTier = 'poor';
      const poorSub = Math.floor(rand() * 5);
      if (poorSub === 1) {
        chestTier = 'leather';
      } else if (poorSub === 2) {
        helmetTier = 'leather';
        bootsTier = 'leather';
      } else if (poorSub === 3) {
        leggingsTier = 'leather';
        bootsTier = 'leather';
      } else if (poorSub === 4) {
        chestTier = 'leather';
        leggingsTier = 'leather';
      }
      // poorSub === 0: completely unarmored starter skin!
    } else if (roll < 0.62) {
      // MIDDLE / SURVIVAL: partial or full Iron & Chainmail mixes
      wealthTier = 'middle';
      const midSub = Math.floor(rand() * 4);
      if (midSub === 0) {
        setFull('iron');
      } else if (midSub === 1) {
        chestTier = 'iron';
        leggingsTier = 'chainmail';
        bootsTier = 'iron';
      } else if (midSub === 2) {
        helmetTier = 'chainmail';
        chestTier = 'iron';
        bootsTier = 'leather';
      } else {
        setFull('chainmail');
      }
    } else if (roll < 0.82) {
      // RICH / PRO: full Diamond or Royal Gold + Diamond
      wealthTier = 'rich';
      if (rand() < 0.72) {
        setFull('diamond');
      } else {
        setFull('diamond');
        helmetTier = 'golden'; // Iconic SMP golden crown / gold helm flex!
      }
    } else {
      // ULTRA RICH / FULL ENCHANTED GOD: glowing Enchanted Netherite or Enchanted Diamond!
      wealthTier = 'enchanted_god';
      setFull(rand() < 0.6 ? 'netherite' : 'diamond');
      enchantedArmor = true;
    }
  } else if (armorStyle === 'enchanted_god') {
    wealthTier = 'enchanted_god';
    setFull(index % 2 === 0 ? 'netherite' : 'diamond');
    enchantedArmor = true;
  } else if (armorStyle === 'none') {
    wealthTier = 'poor';
  } else if (armorStyle === 'leather') {
    wealthTier = 'poor';
    setFull('leather');
  } else if (armorStyle === 'iron') {
    wealthTier = 'middle';
    setFull('iron');
  } else if (armorStyle === 'gold') {
    wealthTier = 'rich';
    setFull('golden');
  } else if (armorStyle === 'diamond') {
    wealthTier = 'rich';
    setFull('diamond');
  } else if (armorStyle === 'netherite') {
    wealthTier = 'rich';
    setFull('netherite');
  } else {
    // 'random': balanced mix including unarmored, iron, gold, diamond, netherite & occasional enchanted
    const slot = index % 10;
    if (slot === 2 || slot === 7) {
      wealthTier = 'poor';
    } else {
      const pool: ArmyArmorTier[] = ['diamond', 'iron', 'netherite', 'golden'];
      const chosen = pool[index % pool.length];
      setFull(chosen);
      wealthTier = chosen === 'netherite' || chosen === 'diamond' ? 'rich' : 'middle';
      if (slot === 0) {
        enchantedArmor = true;
        wealthTier = 'enchanted_god';
      }
    }
  }

  // Resolve right-hand weapon/tool & offhand shield/item!
  let rightAssetId: string | null = null;
  let rightEnchanted = false;
  let leftShield = false;
  let leftAssetId: string | null = null;

  if (weaponStyle === 'none') {
    return {
      wealthTier,
      helmetTier,
      chestTier,
      leggingsTier,
      bootsTier,
      enchantedArmor,
      rightAssetId: null,
      rightEnchanted: false,
      leftShield: false,
      leftAssetId: null,
    };
  }

  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  if (weaponStyle === 'smp_variety' || (armorStyle === 'rich_vs_poor' && weaponStyle === 'random')) {
    // Rich SMP Variety matching player's wealth tier: Pickaxes, Axes, Swords, Shields, Torches, Bows, Maces, Food & Unarmed!
    if (wealthTier === 'poor') {
      const poorRoll = rand();
      if (poorRoll < 0.14) {
        // Shield-only defender!
        rightAssetId = null;
        leftShield = true;
      } else if (poorRoll < 0.24) {
        // Unarmed / holding torch or bread
        rightAssetId = pick(['torch', 'bread', null]);
      } else {
        rightAssetId = pick([
          'wooden_pickaxe',
          'stone_pickaxe',
          'wooden_sword',
          'stone_sword',
          'wooden_axe',
          'stone_axe',
          'wooden_shovel',
          'torch',
        ]);
        leftShield = rand() < 0.25;
        if (!leftShield && rand() < 0.28) leftAssetId = 'torch';
      }
    } else if (wealthTier === 'middle') {
      const midRoll = rand();
      if (midRoll < 0.12) {
        rightAssetId = null;
        leftShield = true;
      } else {
        rightAssetId = pick([
          'iron_sword',
          'iron_axe',
          'iron_pickaxe',
          'iron_shovel',
          'bow',
          'stone_pickaxe',
          'iron_sword',
        ]);
        leftShield = rightAssetId !== 'bow' && rand() < 0.52;
        if (!leftShield && rand() < 0.22) leftAssetId = 'torch';
      }
    } else if (wealthTier === 'rich') {
      rightAssetId = pick([
        'diamond_sword',
        'diamond_axe',
        'diamond_pickaxe',
        'mace',
        'crossbow_loaded',
        'diamond_sword',
        'golden_apple',
      ]);
      leftShield = rightAssetId !== 'crossbow_loaded' && rand() < 0.62;
      if (!leftShield && rand() < 0.35) leftAssetId = 'golden_apple';
    } else {
      // Full Enchanted God gear!
      rightAssetId = pick([
        'netherite_sword',
        'mace',
        'netherite_axe',
        'diamond_sword',
        'netherite_pickaxe',
      ]);
      rightEnchanted = true;
      leftShield = rand() < 0.68;
      if (!leftShield) leftAssetId = 'enchanted_golden_apple';
    }
  } else if (weaponStyle === 'sword_shield') {
    const swords =
      wealthTier === 'poor'
        ? ['wooden_sword', 'stone_sword']
        : wealthTier === 'middle'
          ? ['iron_sword']
          : ['diamond_sword', 'netherite_sword'];
    rightAssetId = swords[index % swords.length];
    rightEnchanted = enchantedArmor;
    leftShield = true;
  } else if (weaponStyle === 'sword') {
    const swords = ['diamond_sword', 'iron_sword', 'netherite_sword'];
    rightAssetId = swords[index % swords.length];
    rightEnchanted = enchantedArmor;
  } else if (weaponStyle === 'mace') {
    rightAssetId = 'mace';
    rightEnchanted = enchantedArmor;
    leftShield = index % 3 === 0;
  } else if (weaponStyle === 'axe_shield') {
    const axes = ['diamond_axe', 'iron_axe', 'netherite_axe'];
    rightAssetId = axes[index % axes.length];
    rightEnchanted = enchantedArmor;
    leftShield = true;
  } else {
    // 'random': varied swords, axes, pickaxes, maces & shields
    const mix = [
      { rightAssetId: 'diamond_sword', leftShield: true },
      { rightAssetId: 'mace', leftShield: false },
      { rightAssetId: 'netherite_sword', leftShield: true },
      { rightAssetId: 'diamond_axe', leftShield: true },
      { rightAssetId: 'iron_pickaxe', leftShield: false },
      { rightAssetId: null, leftShield: true },
      { rightAssetId: 'diamond_pickaxe', leftShield: false },
      { rightAssetId: 'netherite_axe', leftShield: false },
    ];
    const picked = mix[index % mix.length];
    rightAssetId = picked.rightAssetId;
    rightEnchanted = enchantedArmor && Boolean(rightAssetId);
    leftShield = picked.leftShield;
  }

  return {
    wealthTier,
    helmetTier,
    chestTier,
    leggingsTier,
    bootsTier,
    enchantedArmor,
    rightAssetId,
    rightEnchanted,
    leftShield,
    leftAssetId,
  };
}

/**
 * Builds up to 100 REAL UV-mapped Minecraft Player soldiers in either disciplined battle rows,
 * organic 360° full-world random circle surround, or natural SMP world scatter!
 * Supports Rich vs Poor (Unarmored/Leather Noobs -> Iron/Chainmail -> Diamond/Gold -> Full Enchanted Gods),
 * SMP Variety gear (Shield, Sword, Axe, Pickaxe, Shovel, Torch, Bow, Mace, Golden Apple), and real skins!
 */
export function buildBackgroundArmyCrowdGroup(
  count: number,
  options: ArmyCrowdBuildOptions = {}
): BuiltArmyCrowd {
  const safeCount = Math.max(0, Math.min(100, Math.round(count)));
  const formation: ArmyFormationStyle = options.formation ?? 'rows';
  const armorStyle: ArmyArmorStyle = options.armorStyle ?? 'random';
  const weaponStyle: ArmyWeaponStyle = options.weaponStyle ?? 'sword_shield';
  const skinStyle: ArmySkinStyle = options.skinStyle ?? 'random_players';
  const seed = options.seed ?? 1;

  const group = new THREE.Group();
  group.name = `UltraOP_BackgroundArmyCrowd_${safeCount}`;

  if (safeCount <= 0) {
    return {
      group,
      soldierCount: 0,
      formation,
      armorStyle,
      weaponStyle,
      skinStyle,
      hasEnchanted: false,
      dispose: () => {},
    };
  }

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // 1. Assemble real 64x64 Minecraft Skin pool based on skinStyle
  const allAvailableSkins: ArmyCrowdSkinInput[] =
    options.skins && options.skins.length > 0
      ? options.skins
      : typeof document !== 'undefined'
        ? getBuiltInSkins().map((s) => ({
            id: s.id,
            name: s.name,
            dataUrl: s.dataUrl,
            variant: s.variant,
          }))
        : [
            { id: 'builtin-skin-steve', name: 'Steve', dataUrl: '', variant: 'classic' },
            { id: 'builtin-skin-alex', name: 'Alex', dataUrl: '', variant: 'slim' },
            { id: 'builtin-yt-technoblade', name: 'Technoblade', dataUrl: '', variant: 'classic' },
          ];

  const ytUserSet = new Set(POPULAR_YOUTUBER_SKINS.map((y) => y.username.toLowerCase()));
  let chosenSkins = allAvailableSkins;
  if (skinStyle === 'steve_alex') {
    const filtered = allAvailableSkins.filter(
      (s) => s.id === 'builtin-skin-steve' || s.id === 'builtin-skin-alex'
    );
    if (filtered.length > 0) chosenSkins = filtered;
  } else if (skinStyle === 'smp_creators') {
    const filtered = allAvailableSkins.filter(
      (s) =>
        s.id.startsWith('builtin-yt-') ||
        ytUserSet.has(s.name.toLowerCase()) ||
        !s.id.startsWith('builtin-')
    );
    if (filtered.length > 0) chosenSkins = filtered;
  }
  const skinPool = chosenSkins.slice(0, 22);

  // Build shared inner & outer-hat materials for each skin in the pool
  const skinMaterialPool = skinPool.map((sk) => {
    const tex = getCachedArmySkinTexture(sk);
    return {
      inner: trackMat(
        new THREE.MeshLambertMaterial({
          map: tex ?? undefined,
          color: '#FFFFFF',
        })
      ),
      outer: trackMat(
        new THREE.MeshLambertMaterial({
          map: tex ?? undefined,
          color: '#FFFFFF',
          transparent: true,
          alphaTest: 0.12,
          side: THREE.DoubleSide,
        })
      ),
    };
  });

  // 2. Shared Exact 64x64 Minecraft Player Geometries (7 shared geos total!)
  const uv = getPlayerUVSpecs('classic');
  const headGeo = trackGeo(createUVMappedBoxGeometry(8, 8, 8, uv.head.inner, 64, 64, 0, 4 * MC_PIXEL));
  const hatGeo = trackGeo(createUVMappedBoxGeometry(8, 8, 8, uv.head.outer, 64, 64, 0.5, 4 * MC_PIXEL));
  const bodyGeo = trackGeo(createUVMappedBoxGeometry(8, 12, 4, uv.body.inner, 64, 64, 0, 0));
  const rightArmGeo = trackGeo(createUVMappedBoxGeometry(4, 12, 4, uv.rightArm.inner, 64, 64, 0, -4 * MC_PIXEL));
  const leftArmGeo = trackGeo(createUVMappedBoxGeometry(4, 12, 4, uv.leftArm.inner, 64, 64, 0, -4 * MC_PIXEL));
  const rightLegGeo = trackGeo(createUVMappedBoxGeometry(4, 12, 4, uv.rightLeg.inner, 64, 64, 0, -6 * MC_PIXEL));
  const leftLegGeo = trackGeo(createUVMappedBoxGeometry(4, 12, 4, uv.leftLeg.inner, 64, 64, 0, -6 * MC_PIXEL));

  // 3. Shared Official Mojang 64x32 Armor Geometries + Shared Glint Overlays
  const infOuter = getOfficialArmorInflate('helmet');
  const infLeg = getOfficialArmorInflate('leggings');
  const helmetGeo = trackGeo(createUVMappedBoxGeometry(8, 8, 8, ARMOR_UV_SPECS.helmet, 64, 32, infOuter, 4 * MC_PIXEL));
  const chestGeo = trackGeo(createUVMappedBoxGeometry(8, 12, 4, ARMOR_UV_SPECS.chestBody, 64, 32, infOuter, 0));
  const armArmorGeo = trackGeo(createUVMappedBoxGeometry(4, 12, 4, ARMOR_UV_SPECS.chestArm, 64, 32, infOuter, -4 * MC_PIXEL));
  const leggingsWaistGeo = trackGeo(createUVMappedBoxGeometry(8, 12, 4, ARMOR_UV_SPECS.leggingsWaist, 64, 32, infLeg, 0));
  const leggingsLegGeo = trackGeo(createUVMappedBoxGeometry(4, 12, 4, ARMOR_UV_SPECS.leggingsLeg, 64, 32, infLeg, -6 * MC_PIXEL));
  const bootsGeo = trackGeo(createUVMappedBoxGeometry(4, 12, 4, ARMOR_UV_SPECS.bootsLeg, 64, 32, infOuter, -6 * MC_PIXEL));

  const armorMatMap = new Map<
    ArmyArmorTier,
    {
      l1: THREE.MeshLambertMaterial;
      l2: THREE.MeshLambertMaterial;
      l1Glint: THREE.ShaderMaterial | null;
      l2Glint: THREE.ShaderMaterial | null;
    }
  >();

  const needGlint =
    typeof document !== 'undefined' &&
    (armorStyle === 'rich_vs_poor' || armorStyle === 'enchanted_god' || armorStyle === 'random');

  if (armorStyle !== 'none') {
    for (const tier of ARMY_ARMOR_TIERS) {
      const tex1 = getCachedArmyArmorTexture(tier, 1);
      const tex2 = getCachedArmyArmorTexture(tier, 2);
      const canGlintTier = needGlint && (tier === 'netherite' || tier === 'diamond' || tier === 'golden');
      armorMatMap.set(tier, {
        l1: trackMat(
          new THREE.MeshLambertMaterial({
            map: tex1 ?? undefined,
            color: '#FFFFFF',
            transparent: true,
            alphaTest: 0.12,
            side: THREE.DoubleSide,
          })
        ),
        l2: trackMat(
          new THREE.MeshLambertMaterial({
            map: tex2 ?? undefined,
            color: '#FFFFFF',
            transparent: true,
            alphaTest: 0.12,
            side: THREE.DoubleSide,
          })
        ),
        l1Glint: canGlintTier
          ? trackMat(
              createEnchantmentGlintMaterial(ARMY_ENCHANT_SETTINGS, {
                alphaMaskTexture: tex1,
                surfaceKind: 'entity',
              })
            )
          : null,
        l2Glint: canGlintTier
          ? trackMat(
              createEnchantmentGlintMaterial(ARMY_ENCHANT_SETTINGS, {
                alphaMaskTexture: tex2,
                surfaceKind: 'entity',
              })
            )
          : null,
      });
    }
  }

  // 4. Shared Official Mojang 3D Weapon, Tool & Shield Templates (Normal + Enchanted!)
  const weaponTemplates = new Map<string, THREE.Object3D>();
  const getWeaponTemplate = (assetId: string, enchanted = false): THREE.Object3D | null => {
    if (typeof document === 'undefined') return null;
    const key = enchanted ? `${assetId}__ench` : assetId;
    const existing = weaponTemplates.get(key);
    if (existing) return existing;
    const def = getCatalogAssetById(assetId);
    if (!def) return null;
    const built = buildCatalogAssetMesh(def, undefined, null, options.officialLookup ?? null);
    if (enchanted) {
      applyEnchantmentOverlayToGroup(built, ARMY_ENCHANT_SETTINGS, null, 'item');
    }
    weaponTemplates.set(key, built);
    return built;
  };

  const addArmorPiece = (
    parent: THREE.Group,
    geo: THREE.BufferGeometry,
    tier: ArmyArmorTier | null,
    layer: 1 | 2,
    enchanted: boolean
  ) => {
    if (!tier) return;
    const mats = armorMatMap.get(tier);
    if (!mats) return;
    const baseMat = layer === 1 ? mats.l1 : mats.l2;
    const mesh = new THREE.Mesh(geo, baseMat);
    parent.add(mesh);
    if (enchanted) {
      const glintMat = layer === 1 ? mats.l1Glint : mats.l2Glint;
      if (glintMat) {
        const gMesh = new THREE.Mesh(geo, glintMat);
        gMesh.userData.isGlintOverlayMesh = true;
        gMesh.renderOrder = 15;
        mesh.add(gMesh);
      }
    }
  };

  const placements = computeArmyCrowdPlacement(safeCount, formation, seed);
  const gearRand = mulberry32(424242 + safeCount * 17 + Math.round(seed) * 104729);
  const playerScale = 0.9375;
  let hasEnchanted = false;

  for (let i = 0; i < safeCount; i++) {
    const pl = placements[i];
    const soldier = new THREE.Group();
    soldier.position.set(pl.x, 0, pl.z);
    soldier.rotation.y = pl.yaw;
    soldier.scale.setScalar(playerScale);

    const skinIdx =
      formation === 'rows'
        ? (i + Math.abs(seed - 1) * 3) % skinMaterialPool.length
        : Math.floor(gearRand() * skinMaterialPool.length);
    const skinMats = skinMaterialPool[skinIdx];
    const gear = resolveSoldierSocialGear(armorStyle, weaponStyle, i, gearRand);
    if (gear.enchantedArmor || gear.rightEnchanted) hasEnchanted = true;

    const stance = pl.stance;
    const isSneak = stance === 'sneak_crouch';
    const isWalk = stance === 'walking_wander';
    const isRaised = stance === 'weapon_raised';
    const isMining = stance === 'mining_swing';
    const isIdle = stance === 'idle_relaxed';

    const stride = isWalk
      ? (i % 2 === 0 ? 1 : -1) * (0.36 + gearRand() * 0.22)
      : isSneak
        ? 0.08
        : isIdle
          ? (gearRand() - 0.5) * 0.14
          : (i % 2 === 0 ? 1 : -1) * (0.16 + gearRand() * 0.12);

    // Legs (hip at y = 12 * MC_PIXEL; subtle dip on sneak_crouch)
    const hipY = isSneak ? 11.2 * MC_PIXEL : 12 * MC_PIXEL;
    const rLeg = new THREE.Group();
    rLeg.position.set(-2 * MC_PIXEL, hipY, isSneak ? -1.4 * MC_PIXEL : 0);
    rLeg.rotation.x = stride;
    rLeg.add(new THREE.Mesh(rightLegGeo, skinMats.inner));
    addArmorPiece(rLeg, leggingsLegGeo, gear.leggingsTier, 2, gear.enchantedArmor);
    addArmorPiece(rLeg, bootsGeo, gear.bootsTier, 1, gear.enchantedArmor);
    soldier.add(rLeg);

    const lLeg = new THREE.Group();
    lLeg.position.set(2 * MC_PIXEL, hipY, isSneak ? -1.4 * MC_PIXEL : 0);
    lLeg.rotation.x = -stride;
    lLeg.add(new THREE.Mesh(leftLegGeo, skinMats.inner));
    addArmorPiece(lLeg, leggingsLegGeo, gear.leggingsTier, 2, gear.enchantedArmor);
    addArmorPiece(lLeg, bootsGeo, gear.bootsTier, 1, gear.enchantedArmor);
    soldier.add(lLeg);

    // Body / Torso
    const torso = new THREE.Group();
    torso.position.set(0, isSneak ? 16.8 * MC_PIXEL : 18 * MC_PIXEL, isSneak ? 0.6 * MC_PIXEL : 0);
    torso.rotation.x = isSneak ? 0.42 : isWalk ? 0.09 : 0.05;
    torso.add(new THREE.Mesh(bodyGeo, skinMats.inner));
    addArmorPiece(torso, chestGeo, gear.chestTier, 1, gear.enchantedArmor);
    addArmorPiece(torso, leggingsWaistGeo, gear.leggingsTier, 2, gear.enchantedArmor);
    soldier.add(torso);

    // Head + Outer Hat + Optional Official Mojang Helmet (transparent visor shows real face!)
    const head = new THREE.Group();
    head.position.set(0, isSneak ? 21.8 * MC_PIXEL : 24 * MC_PIXEL, isSneak ? 2.4 * MC_PIXEL : 0);
    head.rotation.set(
      isSneak ? 0.12 : (gearRand() - 0.5) * 0.16,
      (gearRand() - 0.5) * (isIdle ? 0.52 : 0.24),
      0
    );
    head.add(new THREE.Mesh(headGeo, skinMats.inner));
    head.add(new THREE.Mesh(hatGeo, skinMats.outer));
    addArmorPiece(head, helmetGeo, gear.helmetTier, 1, gear.enchantedArmor);
    soldier.add(head);

    // Right Arm + Real 3D Weapon / Tool / Torch / Food
    const rArm = new THREE.Group();
    rArm.position.set(-6 * MC_PIXEL, isSneak ? 20.2 * MC_PIXEL : 22 * MC_PIXEL, isSneak ? 1.8 * MC_PIXEL : 0);
    let rArmPitch = -0.22;
    if (gear.rightAssetId) {
      if (gear.rightAssetId === 'bow' || gear.rightAssetId === 'crossbow_loaded') {
        rArmPitch = -1.42;
      } else if (isRaised) {
        rArmPitch = -1.82;
      } else if (isMining) {
        rArmPitch = -1.48;
      } else if (isIdle) {
        rArmPitch = -0.46 - gearRand() * 0.28;
      } else {
        rArmPitch = -1.08;
      }
    } else if (isWalk) {
      rArmPitch = -stride * 0.85;
    } else if (isSneak) {
      rArmPitch = -0.35;
    } else {
      rArmPitch = -0.15 - gearRand() * 0.22;
    }
    rArm.rotation.set(rArmPitch, -0.06, -0.1);
    rArm.add(new THREE.Mesh(rightArmGeo, skinMats.inner));
    addArmorPiece(rArm, armArmorGeo, gear.chestTier, 1, gear.enchantedArmor);

    if (gear.rightAssetId) {
      const tpl = getWeaponTemplate(gear.rightAssetId, gear.rightEnchanted);
      if (tpl) {
        const wClone = tpl.clone();
        wClone.position.set(0, -10.2 * MC_PIXEL, 1.4 * MC_PIXEL);
        if (gear.rightAssetId === 'torch' || gear.rightAssetId === 'bread' || gear.rightAssetId === 'golden_apple') {
          wClone.rotation.set(-rArmPitch * 0.65, 0, 0);
          wClone.scale.setScalar(0.76);
        } else if (gear.rightAssetId === 'bow' || gear.rightAssetId === 'crossbow_loaded') {
          wClone.rotation.set(1.42, 0, 0);
          wClone.scale.setScalar(0.84);
        } else {
          wClone.rotation.set(isRaised ? 1.15 : isIdle ? 0.15 : 0.42, 0, 0);
          wClone.scale.setScalar(gear.rightAssetId === 'mace' ? 0.92 : 0.86);
        }
        rArm.add(wClone);
      }
    }
    soldier.add(rArm);

    // Left Arm + Optional Upright Shield or Offhand Torch/Golden Apple
    const lArm = new THREE.Group();
    lArm.position.set(6 * MC_PIXEL, isSneak ? 20.2 * MC_PIXEL : 22 * MC_PIXEL, isSneak ? 1.8 * MC_PIXEL : 0);
    const lArmPitch = gear.leftShield
      ? -0.76
      : gear.leftAssetId
        ? -0.68
        : isWalk
          ? stride * 0.85
          : isSneak
            ? -0.32
            : -0.18 + gearRand() * 0.2;
    lArm.rotation.set(lArmPitch, 0.08, 0.1);
    lArm.add(new THREE.Mesh(leftArmGeo, skinMats.inner));
    addArmorPiece(lArm, armArmorGeo, gear.chestTier, 1, gear.enchantedArmor);

    if (gear.leftShield) {
      const shieldTpl = getWeaponTemplate('shield', false);
      if (shieldTpl) {
        const sClone = shieldTpl.clone();
        sClone.position.set(0.03, -9.5 * MC_PIXEL, 0.06);
        sClone.rotation.set(0.76, 0.28, -0.1);
        sClone.scale.setScalar(0.86);
        lArm.add(sClone);
      }
    } else if (gear.leftAssetId) {
      const offTpl = getWeaponTemplate(
        gear.leftAssetId,
        gear.leftAssetId === 'enchanted_golden_apple'
      );
      if (offTpl) {
        const oClone = offTpl.clone();
        oClone.position.set(0, -10 * MC_PIXEL, 1.4 * MC_PIXEL);
        oClone.rotation.set(-lArmPitch * 0.65, 0, 0);
        oClone.scale.setScalar(0.72);
        lArm.add(oClone);
      }
    }
    soldier.add(lArm);

    group.add(soldier);
  }

  disableRaycastRecursively(group);

  return {
    group,
    soldierCount: safeCount,
    formation,
    armorStyle,
    weaponStyle,
    skinStyle,
    hasEnchanted,
    dispose: () => {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
